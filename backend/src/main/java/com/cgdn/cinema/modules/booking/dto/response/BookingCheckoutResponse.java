package com.cgdn.cinema.modules.booking.dto.response;

import java.time.LocalDateTime;
import java.util.List;
import com.cgdn.cinema.common.enums.SeatType;

public record BookingCheckoutResponse(
        String checkoutId,
        LocalDateTime expiresAt,
        long totalAmount,
        long discountAmount,
        long payableAmount,
        List<Seat> seats) {

    public record Seat(Long seatId, String label, SeatType type, long price) {
    }
}
