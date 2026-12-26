package com.cgdn.cinema.modules.pricing.service;

import java.time.DayOfWeek;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.Map;
import java.util.List;
import java.util.stream.Collectors;
import com.cgdn.cinema.common.enums.SeatType;
import com.cgdn.cinema.modules.pricing.entity.TicketPrice;
import com.cgdn.cinema.modules.pricing.dto.response.TicketPriceListResponse;
import com.cgdn.cinema.modules.pricing.repository.TicketPriceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PricingService {

    private final TicketPriceRepository ticketPriceRepository;

    /** Read-only catalog for the customer-facing ticket price page. */
    public TicketPriceListResponse getTicketPriceList() {
        var weeklyPrices = ticketPriceRepository.findAll();
        var days = new ArrayList<TicketPriceListResponse.DayPrice>(7);
        for (DayOfWeek day : DayOfWeek.values()) {
            days.add(new TicketPriceListResponse.DayPrice(
                    day.getValue(), dayName(day), pricesForDay(day, weeklyPrices)));
        }
        return new TicketPriceListResponse(days);
    }

    private String dayName(DayOfWeek day) {
        return switch (day) {
            case MONDAY -> "Thứ hai";
            case TUESDAY -> "Thứ ba";
            case WEDNESDAY -> "Thứ tư";
            case THURSDAY -> "Thứ năm";
            case FRIDAY -> "Thứ sáu";
            case SATURDAY -> "Thứ bảy";
            case SUNDAY -> "Chủ nhật";
        };
    }

    /** Giá theo thứ trong tuần của một loại ghế (Q&A #34: khung giờ không ảnh hưởng giá). */
    public Map<DayOfWeek, Long> getPricesByDay(SeatType seatType) {
        return ticketPriceRepository.findAll().stream()
                .filter(row -> row.getSeatType() == seatType)
                .collect(Collectors.toMap(p -> DayOfWeek.of(p.getDayOfWeek()), p -> p.getPrice().longValueExact()));
    }

    /** Giá từng loại ghế trong một ngày. */
    public Map<SeatType, Long> getPricesForDay(DayOfWeek day) {
        return pricesForDay(day, ticketPriceRepository.findByDayOfWeek(day.getValue()));
    }

    private Map<SeatType, Long> pricesForDay(DayOfWeek day, List<TicketPrice> rows) {
        Map<SeatType, Long> prices = new EnumMap<>(SeatType.class);
        rows.stream()
                .filter(p -> p.getDayOfWeek() == day.getValue())
                .forEach(p -> prices.put(p.getSeatType(), p.getPrice().longValueExact()));
        for (SeatType seatType : List.of(SeatType.THUONG, SeatType.VIP, SeatType.GHE_DOI)) {
            if (!prices.containsKey(seatType)) {
                throw new IllegalStateException(
                        "Thiếu cấu hình giá ghế " + seatType + " cho thứ " + day.getValue());
            }
        }
        return prices;
    }
}
