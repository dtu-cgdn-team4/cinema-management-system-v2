package com.cgdn.cinema.modules.ticket.repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Mô hình dữ liệu nội bộ cho màn hình quản lý đặt vé và xuất vé PDF của nhân viên. */
public final class StaffBookingReadModel {

    private StaffBookingReadModel() {
    }

    public enum PickupStatus {
        PENDING, COLLECTED, EXPIRED
    }

    public enum PickupStatusFilter {
        ALL, PENDING, COLLECTED, EXPIRED
    }

    public record Counts(long all, long pending, long collected, long expired, long today) {
    }

    public record Summary(
            long id,
            String bookingCode,
            String channel,
            String customerName,
            String customerPhone,
            long movieId,
            String movieTitle,
            long showtimeId,
            LocalDateTime startsAt,
            LocalDateTime endsAt,
            long roomId,
            String roomName,
            long cinemaId,
            String cinemaName,
            String cinemaAddress,
            List<String> seats,
            BigDecimal totalAmount,
            LocalDateTime paidAt,
            LocalDateTime collectedAt) {

        public Summary {
            seats = seats == null ? List.of() : List.copyOf(seats);
        }

        public Summary withSeats(List<String> seatCodes) {
            return new Summary(id, bookingCode, channel, customerName, customerPhone,
                    movieId, movieTitle, showtimeId, startsAt, endsAt, roomId, roomName,
                    cinemaId, cinemaName, cinemaAddress, seatCodes, totalAmount,
                    paidAt, collectedAt);
        }
    }

    public record SeatItem(
            long seatId,
            String rowName,
            int seatNumber,
            String seatCode,
            String seatType,
            BigDecimal price) {
    }

    public record PaymentItem(
            String method,
            BigDecimal amount,
            String transactionCode,
            String status,
            LocalDateTime occurredAt) {
    }

    public record Detail(
            Summary summary,
            String customerEmail,
            BigDecimal subtotal,
            BigDecimal discountAmount,
            List<SeatItem> seats,
            List<PaymentItem> payments) {

        public Detail {
            seats = seats == null ? List.of() : List.copyOf(seats);
            payments = payments == null ? List.of() : List.copyOf(payments);
        }
    }
}
