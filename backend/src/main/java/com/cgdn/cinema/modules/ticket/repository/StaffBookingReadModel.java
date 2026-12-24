package com.cgdn.cinema.modules.ticket.repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Mô hình dữ liệu nội bộ cho quản lý đặt vé, kiểm soát in lại và soát vé QR 1 lần dùng. */
public final class StaffBookingReadModel {

    private StaffBookingReadModel() {
    }

    public enum PickupStatus {
        PENDING, COLLECTED, EXPIRED
    }

    public enum PickupStatusFilter {
        ALL, PENDING, COLLECTED, EXPIRED
    }

    public enum ReprintReasonCode {
        KET_GIAY, MO_QR, KHACH_MAT_RACH_VE, KHAC
    }

    public enum ReprintAlertType {
        NHAN_VIEN_VUOT_NGUONG, DON_VE_VUOT_NGUONG, CA_HAI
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
            LocalDateTime collectedAt,
            int printCount) {

        public Summary {
            seats = seats == null ? List.of() : List.copyOf(seats);
        }

        public Summary(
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
            this(id, bookingCode, channel, customerName, customerPhone, movieId, movieTitle,
                    showtimeId, startsAt, endsAt, roomId, roomName, cinemaId, cinemaName,
                    cinemaAddress, seats, totalAmount, paidAt, collectedAt, 0);
        }

        public Summary withSeats(List<String> seatCodes) {
            return new Summary(id, bookingCode, channel, customerName, customerPhone,
                    movieId, movieTitle, showtimeId, startsAt, endsAt, roomId, roomName,
                    cinemaId, cinemaName, cinemaAddress, seatCodes, totalAmount,
                    paidAt, collectedAt, printCount);
        }
    }

    public record SeatItem(
            long showtimeSeatId,
            long seatId,
            String rowName,
            int seatNumber,
            String seatCode,
            String seatType,
            BigDecimal price,
            LocalDateTime checkedInAt,
            String checkedInByName) {

        public SeatItem(
                long seatId,
                String rowName,
                int seatNumber,
                String seatCode,
                String seatType,
                BigDecimal price) {
            this(seatId, seatId, rowName, seatNumber, seatCode, seatType, price, null, null);
        }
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

    public record ReprintLogItem(
            long id,
            long bookingId,
            String bookingCode,
            String movieTitle,
            LocalDateTime showtimeStartsAt,
            String roomName,
            long cinemaId,
            String cinemaName,
            List<String> seats,
            String customerName,
            String customerPhone,
            String customerEmail,
            long staffId,
            String staffUsername,
            String staffFullName,
            int reprintNumber,
            String reasonCode,
            String reasonDetail,
            LocalDateTime reprintedAt,
            boolean abnormalAlert,
            String alertType,
            boolean verified,
            String verifiedByName,
            LocalDateTime verifiedAt,
            String verifyNote) {

        public ReprintLogItem {
            seats = seats == null ? List.of() : List.copyOf(seats);
        }

        public ReprintLogItem withSeats(List<String> seatCodes) {
            return new ReprintLogItem(id, bookingId, bookingCode, movieTitle, showtimeStartsAt,
                    roomName, cinemaId, cinemaName, seatCodes, customerName, customerPhone,
                    customerEmail, staffId, staffUsername, staffFullName, reprintNumber,
                    reasonCode, reasonDetail, reprintedAt, abnormalAlert, alertType, verified,
                    verifiedByName, verifiedAt, verifyNote);
        }
    }

    public record ReprintSummaryCounts(
            long totalReprints,
            long unverifiedAlerts,
            long flaggedStaffToday) {
    }
}
