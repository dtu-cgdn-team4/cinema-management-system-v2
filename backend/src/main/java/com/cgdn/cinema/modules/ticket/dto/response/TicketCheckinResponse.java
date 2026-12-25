package com.cgdn.cinema.modules.ticket.dto.response;

import java.time.LocalDateTime;
import java.util.List;

/** Kết quả xác nhận soát vé vào rạp cho các ghế đã chọn. */
public record TicketCheckinResponse(
        String bookingCode,
        List<String> checkedInSeats,
        LocalDateTime checkedInAt,
        String checkedInByName,
        int totalSeats,
        int totalCheckedInSeats) {

    public TicketCheckinResponse {
        checkedInSeats = checkedInSeats == null ? List.of() : List.copyOf(checkedInSeats);
    }
}
