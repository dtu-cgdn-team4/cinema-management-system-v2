package com.cgdn.cinema.modules.ticket.dto.response;

import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatus;
import java.time.LocalDateTime;

/** Kết quả xác nhận nhận vé tại quầy. */
public record CollectBookingResponse(
        String bookingCode,
        PickupStatus pickupStatus,
        LocalDateTime collectedAt,
        int seatCount,
        LocalDateTime serverTime,
        String timeZone) {
}
