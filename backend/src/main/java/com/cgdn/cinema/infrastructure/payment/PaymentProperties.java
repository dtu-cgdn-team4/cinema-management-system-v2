package com.cgdn.cinema.infrastructure.payment;

import java.math.BigDecimal;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Cấu hình cổng thanh toán, tiền tố app.payment; khóa bí mật lấy từ .env. */
@ConfigurationProperties(prefix = "app.payment")
public record PaymentProperties(PayPal paypal, VnPay vnpay) {

    public record PayPal(String baseUrl, String clientId, String clientSecret, BigDecimal vndPerUsd,
                         String returnUrl, String cancelUrl) {
    }

    public record VnPay(String payUrl, String tmnCode, String hashSecret, String returnUrl) {
    }
}
