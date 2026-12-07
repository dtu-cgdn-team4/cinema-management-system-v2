package com.cgdn.cinema.modules.booking.dto.response;

import java.time.LocalDateTime;
import java.util.List;
import com.cgdn.cinema.common.enums.SeatType;

/**
 * Tiền đã chốt khi khách bấm xác nhận. promotionCode null khi khuyến mãi được áp là khuyến mãi tự động (kể cả khi
 * khách có nhập mã nhưng mã giảm ít hơn, Q&A #57) hoặc khi không có khuyến mãi.
 */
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
