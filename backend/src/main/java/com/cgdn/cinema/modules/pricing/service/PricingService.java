package com.cgdn.cinema.modules.pricing.service;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.Arrays;
import com.cgdn.cinema.common.enums.SeatType;
import com.cgdn.cinema.common.enums.TicketPriceStatus;
import com.cgdn.cinema.modules.pricing.entity.TicketPrice;
import com.cgdn.cinema.modules.pricing.repository.TicketPriceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PricingService {

    private static final Comparator<TicketPrice> SPECIFICITY = Comparator
            .comparingLong(PricingService::effectiveSpanDays)
            .thenComparingLong(price -> Duration.between(price.getStartTime(), price.getEndTime()).toMinutes())
            .thenComparingInt(price -> price.getApplicableDays().split(",").length)
            .thenComparing(TicketPrice::getUpdatedAt, Comparator.nullsLast(Comparator.reverseOrder()))
            .thenComparing(TicketPrice::getId, Comparator.reverseOrder());

    private final TicketPriceRepository ticketPriceRepository;

    /** Giá theo thứ trong tuần của một loại ghế (Q&A #34: khung giờ không ảnh hưởng giá). */
    public Map<DayOfWeek, Long> getPricesByDay(SeatType seatType) {
        return ticketPriceRepository.findBySeatType(seatType).stream()
                .collect(Collectors.toMap(p -> DayOfWeek.of(p.getDayOfWeek()), p -> p.getPrice().longValue()));
    }

    /** Giá từng loại ghế trong một ngày. */
    public Map<SeatType, Long> getPricesForDay(DayOfWeek day) {
        Map<SeatType, Long> prices = new EnumMap<>(SeatType.class);
        ticketPriceRepository.findAll().stream()
                .filter(p -> p.getStatus() == TicketPriceStatus.ACTIVE)
                .filter(p -> p.getFormat().equals("2D"))
                .filter(p -> Arrays.stream(p.getApplicableDays().split(","))
                        .anyMatch(value -> Integer.parseInt(value) == day.getValue()))
                .forEach(p -> prices.put(p.getSeatType(), p.getPrice().longValue()));
        // ponytail: giá VIP chưa chốt (business-rules "Câu hỏi còn mở"), tạm lấy giá ghế thường
        prices.putIfAbsent(SeatType.VIP, prices.get(SeatType.THUONG));
        return prices;
    }

    /** Giá áp dụng tại thời điểm suất chiếu theo ngày, giờ, định dạng và thời hạn cấu hình. */
    public Map<SeatType, Long> getPricesForShowtime(LocalDateTime start, String format) {
        Map<SeatType, Long> prices = new EnumMap<>(SeatType.class);
        int day = start.getDayOfWeek().getValue();
        ticketPriceRepository.findAll().stream()
                .filter(p -> p.getStatus() == TicketPriceStatus.ACTIVE)
                .filter(p -> p.getFormat().equalsIgnoreCase(format))
                .filter(p -> Arrays.stream(p.getApplicableDays().split(","))
                        .anyMatch(value -> Integer.parseInt(value) == day))
                .filter(p -> !start.toLocalTime().isBefore(p.getStartTime())
                        && start.toLocalTime().isBefore(p.getEndTime()))
                .filter(p -> p.getEffectiveStartDate() == null
                        || !start.toLocalDate().isBefore(p.getEffectiveStartDate()))
                .filter(p -> p.getEffectiveEndDate() == null
                        || !start.toLocalDate().isAfter(p.getEffectiveEndDate()))
                .sorted(SPECIFICITY)
                .forEach(p -> prices.putIfAbsent(p.getSeatType(), p.getPrice().longValue()));
        prices.putIfAbsent(SeatType.VIP, prices.get(SeatType.THUONG));
        return prices;
    }

    private static long effectiveSpanDays(TicketPrice price) {
        if (price.getEffectiveStartDate() == null || price.getEffectiveEndDate() == null) return Long.MAX_VALUE;
        return ChronoUnit.DAYS.between(price.getEffectiveStartDate(), price.getEffectiveEndDate()) + 1;
    }
}
