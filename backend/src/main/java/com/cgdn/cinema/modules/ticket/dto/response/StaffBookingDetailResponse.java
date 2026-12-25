package com.cgdn.cinema.modules.ticket.dto.response;

import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Chi tiết đơn đặt vé để nhân viên đối chiếu trước khi xác nhận và xuất PDF 80mm. */
public record StaffBookingDetailResponse(
        String bookingCode,
        String channel,
        PickupStatus pickupStatus,
        LocalDateTime paidAt,
        LocalDateTime collectedAt,
        int printCount,
        Movie movie,
        Cinema cinema,
        Room room,
        Showtime showtime,
        Customer customer,
        List<SeatTicket> seats,
        BigDecimal subtotal,
        BigDecimal discountAmount,
        BigDecimal totalAmount,
        String currency,
        List<Payment> payments,
        LocalDateTime serverTime,
        String timeZone) {

    public StaffBookingDetailResponse {
        seats = seats == null ? List.of() : List.copyOf(seats);
        payments = payments == null ? List.of() : List.copyOf(payments);
    }

    public record Movie(long id, String title) {
    }

    public record Cinema(long id, String name, String address) {
    }

    public record Room(long id, String name) {
    }

    public record Showtime(long id, LocalDateTime startsAt, LocalDateTime endsAt) {
    }

    public record Customer(String name, String phoneNumber, String email) {
    }

    public record SeatTicket(
            long seatId,
            String seatCode,
            String seatType,
            BigDecimal price,
            String ticketCode,
            boolean checkedIn,
            LocalDateTime checkedInAt,
            String checkedInByName) {
    }

    public record Payment(
            String method,
            BigDecimal amount,
            String transactionCode,
            String status,
            LocalDateTime occurredAt) {
    }
}
