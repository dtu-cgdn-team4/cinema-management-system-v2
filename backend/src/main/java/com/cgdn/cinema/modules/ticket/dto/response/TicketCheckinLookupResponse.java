package com.cgdn.cinema.modules.ticket.dto.response;

import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatus;
import java.time.LocalDateTime;
import java.util.List;

/** Kết quả tra cứu mã QR để nhân viên đối chiếu ghế và soát vé vào rạp. */
public record TicketCheckinLookupResponse(
        String bookingCode,
        String channel,
        PickupStatus pickupStatus,
        boolean expired,
        boolean alreadyUsed,
        String scannedSeatCode,
        StaffBookingDetailResponse.Movie movie,
        StaffBookingDetailResponse.Cinema cinema,
        StaffBookingDetailResponse.Room room,
        StaffBookingDetailResponse.Showtime showtime,
        StaffBookingDetailResponse.Customer customer,
        List<CheckinSeat> seats,
        LocalDateTime serverTime,
        String timeZone) {

    public TicketCheckinLookupResponse {
        seats = seats == null ? List.of() : List.copyOf(seats);
    }

    public record CheckinSeat(
            long showtimeSeatId,
            String seatCode,
            String seatType,
            String ticketCode,
            boolean checkedIn,
            LocalDateTime checkedInAt,
            String checkedInByName) {
    }
}
