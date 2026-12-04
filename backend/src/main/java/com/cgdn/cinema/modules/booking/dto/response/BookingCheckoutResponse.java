package com.cgdn.cinema.modules.booking.dto.response;

import java.time.LocalDateTime;
import java.util.List;
import com.cgdn.cinema.common.enums.SeatType;

/** Tiền đã chốt khi khách bấm xác nhận; promotionCode null khi khuyến mãi tự động hoặc không có khuyến mãi. */
public record BookingCheckoutResponse(
        LocalDateTime expiresAt,
        long totalAmount,
        long discountAmount,
        long payableAmount,
        String promotionCode,
        String promotionTitle,
        List<Seat> seats) {

    public record Seat(Long seatId, String label, SeatType type, long price) {
    }
}
