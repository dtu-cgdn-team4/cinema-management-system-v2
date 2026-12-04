package com.cgdn.cinema.modules.booking.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Thông tin người nhận vé (có thể khác chủ tài khoản, #31) và mã khuyến mãi nếu có. */
public record BookingConfirmRequest(
        @NotBlank(message = "Vui lòng nhập họ tên người nhận.")
        @Size(max = 255, message = "Họ tên tối đa 255 ký tự.")
        String recipientName,

        // Cùng định dạng với đăng ký: nhân viên tìm vé theo SĐT người nhận (#19)
        @NotBlank(message = "Vui lòng nhập số điện thoại người nhận.")
        @Pattern(regexp = "0[35789][0-9]{8}",
                message = "Số điện thoại phải gồm 10 số và bắt đầu bằng 03, 05, 07, 08 hoặc 09.")
        String recipientPhone,

        @NotBlank(message = "Vui lòng nhập email người nhận.")
        @Email(message = "Email không đúng định dạng.")
        @Size(max = 255, message = "Email tối đa 255 ký tự.")
        String recipientEmail,

        @Size(max = 50, message = "Mã khuyến mãi tối đa 50 ký tự.")
        String promotionCode) {
}
