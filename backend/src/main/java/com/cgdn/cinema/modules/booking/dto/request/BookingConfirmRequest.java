package com.cgdn.cinema.modules.booking.dto.request;

import jakarta.validation.constraints.Size;

/**
 * Mã khuyến mãi khách nhập, có thể trống. Không có thông tin người nhận: vé gửi tới tài khoản đặt (Q&A #56).
 */
public record BookingConfirmRequest(
        @Size(max = 50, message = "Mã khuyến mãi tối đa 50 ký tự.")
        String promotionCode) {
}
