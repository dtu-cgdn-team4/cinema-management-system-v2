package com.cgdn.cinema.modules.payment.dto.response;

import java.time.LocalDateTime;
import com.cgdn.cinema.common.enums.PaymentMethod;

/** Frontend chuyển khách tới {@code paymentUrl}; quá {@code expiresAt} (hạn giữ ghế) thì giao dịch không còn dùng. */
public record PaymentCreateResponse(PaymentMethod method, String paymentUrl, long amount, LocalDateTime expiresAt) {
}
