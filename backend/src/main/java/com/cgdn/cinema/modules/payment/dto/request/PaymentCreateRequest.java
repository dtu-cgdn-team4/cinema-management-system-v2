package com.cgdn.cinema.modules.payment.dto.request;

import com.cgdn.cinema.common.enums.PaymentMethod;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Khách bấm thanh toán ở màn xác nhận đặt vé; mã khuyến mãi như ở bước xác nhận. */
public record PaymentCreateRequest(
        @NotNull(message = "Vui lòng chọn phương thức thanh toán.")
        PaymentMethod method,

        @Size(max = 50, message = "Mã khuyến mãi tối đa 50 ký tự.")
        String promotionCode
) {
}
