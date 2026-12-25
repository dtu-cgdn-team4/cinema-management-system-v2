package com.cgdn.cinema.modules.pricing.service;

import java.time.DayOfWeek;
import java.util.EnumMap;
import java.util.Map;
import com.cgdn.cinema.common.enums.SeatType;
import com.cgdn.cinema.modules.pricing.repository.TicketPriceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PricingService {

    private final TicketPriceRepository ticketPriceRepository;

    public Map<SeatType, Long> getPricesForDay(DayOfWeek day) {
        Map<SeatType, Long> prices = new EnumMap<>(SeatType.class);
        ticketPriceRepository.findByDayOfWeek(day.getValue())
                .forEach(row -> prices.put(row.getSeatType(), row.getPrice().longValueExact()));
        return prices;
    }
}
