package com.cgdn.cinema.modules.ticket.dto.response;

import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Danh sách đặt vé và số lượng thống kê nhanh theo trạng thái cho nhân viên quầy vé. */
public record StaffBookingListResponse(
        PageResponse<Item> bookings,
        Counts counts,
        LocalDateTime serverTime,
        String timeZone) {

    public record Counts(long all, long pending, long collected, long expired, long today) {
    }

    public record Item(
            String bookingCode,
            String channel,
            String customerName,
            String customerPhone,
            Movie movie,
            Showtime showtime,
            List<String> seats,
            BigDecimal totalAmount,
            String currency,
            PickupStatus pickupStatus,
            LocalDateTime paidAt,
            LocalDateTime collectedAt,
            int printCount) {

        public Item {
            seats = seats == null ? List.of() : List.copyOf(seats);
        }
    }

    public record Movie(long id, String title) {
    }

    public record Showtime(
            long id,
            LocalDateTime startsAt,
            LocalDateTime endsAt,
            String roomName,
            long cinemaId,
            String cinemaName) {
    }
}
