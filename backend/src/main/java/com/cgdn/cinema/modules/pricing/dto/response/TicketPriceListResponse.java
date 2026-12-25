package com.cgdn.cinema.modules.pricing.dto.response;

import java.util.List;
import java.util.Map;
import com.cgdn.cinema.common.enums.SeatType;

/** Public ticket prices grouped by ISO day of week (1 = Monday, 7 = Sunday). */
public record TicketPriceListResponse(List<DayPrice> days) {

    public record DayPrice(int dayOfWeek, String dayName, Map<SeatType, Long> prices) {}
}
