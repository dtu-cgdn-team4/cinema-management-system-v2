package com.cgdn.cinema.modules.payment.controller;

import java.util.Map;
import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.modules.payment.dto.request.PaymentCreateRequest;
import com.cgdn.cinema.modules.payment.dto.response.PaymentCreateResponse;
import com.cgdn.cinema.modules.payment.dto.response.PaymentResultResponse;
import com.cgdn.cinema.modules.payment.dto.response.VnPayIpnResponse;
import com.cgdn.cinema.modules.payment.service.PaymentService;
import com.cgdn.cinema.security.CustomUserDetails;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RestController
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    @PostMapping("/api/v1/showtimes/{showtimeId}/payments")
    public ApiResponse<PaymentCreateResponse> create(
            @PathVariable Long showtimeId,
            @AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody PaymentCreateRequest request,
            HttpServletRequest httpRequest) {
        return ApiResponse.success(paymentService.create(user.getId(), showtimeId, request,
                httpRequest.getRemoteAddr()));
    }

    @PostMapping("/api/v1/payments/paypal/{orderId}/capture")
    public ApiResponse<PaymentResultResponse> capturePayPal(
            @PathVariable String orderId,
            @AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success(paymentService.capturePayPal(user.getId(), orderId));
    }

    /** Frontend gửi nguyên query string VNPAY gắn vào Return URL. */
    @GetMapping("/api/v1/payments/vnpay/return")
    public ApiResponse<PaymentResultResponse> vnPayReturn(@RequestParam Map<String, String> params) {
        return ApiResponse.success(paymentService.handleVnPay(params).result());
    }

    /** VNPAY gọi server tới server (URL IPN khai ở trang quản trị merchant VNPAY). */
    @GetMapping("/api/v1/payments/vnpay/ipn")
    public VnPayIpnResponse vnPayIpn(@RequestParam Map<String, String> params) {
        try {
            return paymentService.handleVnPay(params).alreadyConfirmed()
                    ? VnPayIpnResponse.ALREADY_CONFIRMED
                    : VnPayIpnResponse.CONFIRMED;
        } catch (BusinessException ex) {
            return VnPayIpnResponse.of(ex.getErrorCode());
        } catch (RuntimeException ex) {
            log.error("Xử lý IPN VNPAY thất bại", ex);
            return VnPayIpnResponse.UNKNOWN_ERROR;
        }
    }
}
