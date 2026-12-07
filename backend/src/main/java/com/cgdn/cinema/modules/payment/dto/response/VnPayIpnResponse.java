package com.cgdn.cinema.modules.payment.dto.response;

import com.cgdn.cinema.exception.ErrorCode;
import com.fasterxml.jackson.annotation.JsonProperty;

/** Phản hồi IPN đúng định dạng VNPAY yêu cầu, không bọc ApiResponse. */
public record VnPayIpnResponse(@JsonProperty("RspCode") String rspCode, @JsonProperty("Message") String message) {

    public static final VnPayIpnResponse CONFIRMED = new VnPayIpnResponse("00", "Confirm Success");
    public static final VnPayIpnResponse ALREADY_CONFIRMED = new VnPayIpnResponse("02", "Order already confirmed");
    public static final VnPayIpnResponse UNKNOWN_ERROR = new VnPayIpnResponse("99", "Unknown error");

    public static VnPayIpnResponse of(ErrorCode error) {
        return switch (error) {
            case PAYMENT_INVALID_SIGNATURE -> new VnPayIpnResponse("97", "Invalid signature");
            case PAYMENT_NOT_FOUND -> new VnPayIpnResponse("01", "Order not found");
            case PAYMENT_AMOUNT_MISMATCH -> new VnPayIpnResponse("04", "Invalid amount");
            default -> UNKNOWN_ERROR;
        };
    }
}
