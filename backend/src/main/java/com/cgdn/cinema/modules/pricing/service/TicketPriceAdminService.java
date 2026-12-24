package com.cgdn.cinema.modules.pricing.service;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import com.cgdn.cinema.common.enums.TicketPriceStatus;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.pricing.dto.request.TicketPriceRequest;
import com.cgdn.cinema.modules.pricing.dto.response.TicketPriceResponse;
import com.cgdn.cinema.modules.pricing.entity.TicketPrice;
import com.cgdn.cinema.modules.pricing.repository.TicketPriceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TicketPriceAdminService {

    private final TicketPriceRepository repository;

    public List<TicketPriceResponse> getTicketPrices() {
        return repository.findAllByOrderByDayOfWeekAscSeatTypeAsc().stream()
                .filter(price -> price.getStatus() != TicketPriceStatus.DELETED)
                .map(TicketPriceAdminService::toResponse).toList();
    }

    public List<TicketPriceResponse> getActiveTicketPrices() {
        LocalDate today = LocalDate.now();
        return repository.findAllByOrderByDayOfWeekAscSeatTypeAsc().stream()
                .filter(price -> price.getStatus() == TicketPriceStatus.ACTIVE)
                .filter(price -> price.getEffectiveStartDate() == null || !today.isBefore(price.getEffectiveStartDate()))
                .filter(price -> price.getEffectiveEndDate() == null || !today.isAfter(price.getEffectiveEndDate()))
                .map(TicketPriceAdminService::toResponse).toList();
    }

    public TicketPriceResponse getTicketPrice(Long id) {
        return toResponse(findById(id));
    }

    @Transactional
    public TicketPriceResponse update(Long id, TicketPriceRequest request) {
        TicketPrice ticketPrice = findById(id);
        validateSchedule(request);
        apply(ticketPrice, request);
        return toResponse(repository.save(ticketPrice));
    }

    @Transactional
    public void delete(Long id) {
        TicketPrice ticketPrice = findById(id);
        ticketPrice.setStatus(TicketPriceStatus.DELETED);
        repository.save(ticketPrice);
    }

    private TicketPrice findById(Long id) {
        return repository.findById(id).filter(price -> price.getStatus() != TicketPriceStatus.DELETED)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "Không tìm thấy cấu hình giá vé."));
    }

    private void validateSchedule(TicketPriceRequest request) {
        if (request.price().compareTo(java.math.BigDecimal.valueOf(1000)) < 0
                || request.price().remainder(java.math.BigDecimal.valueOf(1000)).compareTo(java.math.BigDecimal.ZERO) != 0) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Giá vé phải từ 1.000 VND và là bội số của 1.000 VND.");
        }
        if (!request.endTime().isAfter(request.startTime())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Giờ kết thúc phải sau giờ bắt đầu.");
        }
        if (request.effectiveStartDate() != null && request.effectiveEndDate() != null
                && request.effectiveEndDate().isBefore(request.effectiveStartDate())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.");
        }
        if (request.applicableDays().stream().distinct().count() != request.applicableDays().size()) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Ngày áp dụng không được lặp lại.");
        }
    }

    private void ensureNoActiveOverlap(TicketPriceRequest request, Long currentId) {
        if (request.status() != TicketPriceStatus.ACTIVE) return;
        Set<Integer> requestedDays = Set.copyOf(request.applicableDays());
        boolean overlaps = repository.findAll().stream()
                .filter(existing -> !existing.getId().equals(currentId))
                .filter(existing -> existing.getStatus() == TicketPriceStatus.ACTIVE)
                .filter(existing -> existing.getSeatType() == request.seatType())
                .filter(existing -> existing.getFormat().equals(request.format()))
                .anyMatch(existing -> schedulesOverlap(existing, request, requestedDays));
        if (overlaps) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Lịch áp dụng đang trùng với một cấu hình hoạt động khác cùng loại ghế và định dạng.");
        }
    }

    private boolean schedulesOverlap(TicketPrice existing, TicketPriceRequest request, Set<Integer> requestedDays) {
        Set<Integer> existingDays = parseDays(existing.getApplicableDays());
        boolean commonDay = existingDays.stream().anyMatch(requestedDays::contains);
        boolean commonTime = request.startTime().isBefore(existing.getEndTime())
                && existing.getStartTime().isBefore(request.endTime());
        boolean commonDate = dateRangesOverlap(existing.getEffectiveStartDate(), existing.getEffectiveEndDate(),
                request.effectiveStartDate(), request.effectiveEndDate());
        return commonDay && commonTime && commonDate;
    }

    private boolean dateRangesOverlap(java.time.LocalDate aStart, java.time.LocalDate aEnd,
                                      java.time.LocalDate bStart, java.time.LocalDate bEnd) {
        return (aEnd == null || bStart == null || !aEnd.isBefore(bStart))
                && (bEnd == null || aStart == null || !bEnd.isBefore(aStart));
    }

    private void apply(TicketPrice ticketPrice, TicketPriceRequest request) {
        ticketPrice.setName(request.name().trim());
        List<Integer> sortedDays = request.applicableDays().stream().distinct().sorted().toList();
        ticketPrice.setDayOfWeek(sortedDays.get(0));
        ticketPrice.setSeatType(request.seatType());
        ticketPrice.setPrice(request.price());
        ticketPrice.setFormat(request.format());
        ticketPrice.setApplicableDays(sortedDays.stream().map(String::valueOf).collect(Collectors.joining(",")));
        ticketPrice.setStartTime(request.startTime());
        ticketPrice.setEndTime(request.endTime());
        ticketPrice.setEffectiveStartDate(request.effectiveStartDate());
        ticketPrice.setEffectiveEndDate(request.effectiveEndDate());
        ticketPrice.setCondition(request.condition() == null || request.condition().isBlank()
                ? null : request.condition().trim());
        ticketPrice.setStatus(request.status());
    }

    private static TicketPriceResponse toResponse(TicketPrice ticketPrice) {
        return new TicketPriceResponse(ticketPrice.getId(), ticketPrice.getName(), ticketPrice.getSeatType(),
                ticketPrice.getFormat(), parseDays(ticketPrice.getApplicableDays()).stream().sorted().toList(),
                ticketPrice.getStartTime(),
                ticketPrice.getEndTime(), ticketPrice.getPrice(), ticketPrice.getEffectiveStartDate(),
                ticketPrice.getEffectiveEndDate(), ticketPrice.getCondition(), ticketPrice.getStatus());
    }

    private static Set<Integer> parseDays(String days) {
        if (days == null || days.isBlank()) return Set.of();
        return Arrays.stream(days.split(",")).map(Integer::valueOf).collect(Collectors.toSet());
    }
}
