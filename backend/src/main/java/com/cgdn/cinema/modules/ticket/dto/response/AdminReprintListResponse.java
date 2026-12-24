package com.cgdn.cinema.modules.ticket.dto.response;

import com.cgdn.cinema.common.response.PageResponse;
import java.time.LocalDateTime;
import java.util.List;

/** Danh sách lịch sử in lại vé và cảnh báo bất thường cho quản trị viên. */
public record AdminReprintListResponse(
        PageResponse<AdminReprintItem> reprints,
        SummaryCounts counts,
        int staffDailyThreshold,
        int bookingReprintThreshold,
        LocalDateTime serverTime,
        String timeZone) {

    public record SummaryCounts(
            long totalReprints,
            long unverifiedAlerts,
            long flaggedStaffToday) {
    }

    public record AdminReprintItem(
            long id,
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

        public AdminReprintItem {
            seats = seats == null ? List.of() : List.copyOf(seats);
        }

        public AdminReprintItem withSeats(List<String> seatCodes) {
            return new AdminReprintItem(id, bookingCode, movieTitle, showtimeStartsAt, roomName,
                    cinemaId, cinemaName, seatCodes, customerName, customerPhone, customerEmail,
                    staffId, staffUsername, staffFullName, reprintNumber, reasonCode, reasonDetail,
                    reprintedAt, abnormalAlert, alertType, verified, verifiedByName,
                    verifiedAt, verifyNote);
        }
    }
}
