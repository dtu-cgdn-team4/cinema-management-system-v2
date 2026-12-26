package com.cgdn.cinema.modules.pricing.dto.response;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import com.cgdn.cinema.common.enums.SeatType;
import com.cgdn.cinema.common.enums.TicketPriceStatus;

public record TicketPriceResponse(
        Long id,
        String name,
        SeatType seatType,
        String format,
        List<Integer> applicableDays,
        LocalTime startTime,
        LocalTime endTime,
        BigDecimal price,
        LocalDate effectiveStartDate,
        LocalDate effectiveEndDate,
        String condition,
        TicketPriceStatus status) {
}
