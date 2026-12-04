package com.cgdn.cinema.modules.payment.dto.response;

import com.cgdn.cinema.common.enums.PaymentMethod;
import com.cgdn.cinema.common.enums.PaymentStatus;

/** Kết quả giao dịch; {@code bookingCode} có khi THANH_CONG, dùng mở chi tiết vé. */
public record PaymentResultResponse(PaymentMethod method, PaymentStatus status, long amount, String bookingCode) {
}
