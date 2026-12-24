package com.cgdn.cinema.modules.ticket.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Yêu cầu xác nhận soát vé QR 1 lần dùng cho từng ghế trong đơn. */
public record SeatCheckinRequest(
        @NotBlank(message = "Mã đặt vé không được để trống.")
        String bookingCode,
        @NotEmpty(message = "Vui lòng chọn ít nhất một ghế cần soát vào rạp.")
        List<@NotBlank(message = "Mã ghế không hợp lệ.") String> seatCodes) {

    public SeatCheckinRequest {
        seatCodes = seatCodes == null
                ? List.of()
                : Collections.unmodifiableList(new ArrayList<>(seatCodes));
    }
}
