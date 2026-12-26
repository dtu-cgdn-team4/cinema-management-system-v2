package com.cgdn.cinema.modules.pricing.service;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.List;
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
                .map(TicketPriceAdminService::toResponse).toList();
    }

    public TicketPriceResponse getTicketPrice(Long id) {
        return toResponse(findById(id));
    }

    @Transactional
    public TicketPriceResponse update(Long id, TicketPriceRequest request) {
        TicketPrice row = findById(id);
        if (request.price().remainder(BigDecimal.valueOf(1000)).signum() != 0) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Giá vé phải là bội số của 1.000 VND.");
        }
        row.setPrice(request.price());
        return toResponse(row);
    }

    private TicketPrice findById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "Không tìm thấy giá vé."));
    }

    // Preserve the public API shape for existing clients.
    private static TicketPriceResponse toResponse(TicketPrice row) {
        int day = row.getDayOfWeek();
        String label = day == 7 ? "Chủ nhật" : "Thứ " + (day + 1);
        return new TicketPriceResponse(row.getId(), label, row.getSeatType(), "2D", List.of(day),
                LocalTime.MIN, LocalTime.of(23, 59, 59), row.getPrice(), null, null, null, TicketPriceStatus.ACTIVE);
    }
}
