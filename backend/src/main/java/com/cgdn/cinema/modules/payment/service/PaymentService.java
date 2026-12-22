package com.cgdn.cinema.modules.payment.service;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.PaymentMethod;
import com.cgdn.cinema.common.enums.PaymentStatus;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.infrastructure.payment.PayPalClient;
import com.cgdn.cinema.infrastructure.payment.VnPayClient;
import com.cgdn.cinema.modules.booking.dto.response.BookingCheckoutResponse;
import com.cgdn.cinema.modules.booking.service.BookingCheckoutService;
import com.cgdn.cinema.modules.booking.service.OnlineBookingService;
import com.cgdn.cinema.modules.payment.dto.request.PaymentCreateRequest;
import com.cgdn.cinema.modules.payment.dto.response.PaymentCreateResponse;
import com.cgdn.cinema.modules.payment.dto.response.PaymentResultResponse;
import com.cgdn.cinema.modules.payment.entity.Payment;
import com.cgdn.cinema.modules.payment.repository.PaymentRepository;
import com.cgdn.cinema.modules.user.service.AccountService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Thanh toán đơn online qua PayPal hoặc VNPAY (architecture.md, luồng đặt vé bước 5, 6). Khách bấm thanh toán:
 * chốt giá, khuyến mãi (#25) và lưu giao dịch CHO_THANH_TOAN, chưa có đơn. Cổng báo thành công: tạo đơn, ghế sang
 * DA_THANH_TOAN. Thất bại hoặc bỏ dở: chưa có đơn, ghế giữ tới hết hạn, khách thanh toán lại được (business-rules).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentService {

    private final BookingCheckoutService bookingCheckoutService;
    private final OnlineBookingService onlineBookingService;
    private final AccountService accountService;
    private final PaymentRepository paymentRepository;
    private final PayPalClient payPalClient;
    private final VnPayClient vnPayClient;
    private final Clock clock;

    /** Kết quả VNPAY; {@code alreadyConfirmed} khi giao dịch đã được IPN hoặc Return URL xử lý trước đó. */
    public record VnPayOutcome(boolean alreadyConfirmed, PaymentResultResponse result) {
    }

    /** Không mở transaction: chốt giá commit trước, rồi mới gọi cổng thanh toán. */
    public PaymentCreateResponse create(Long userId, Long showtimeId, PaymentCreateRequest request, String clientIp) {
        String phone = accountService.getProfile(userId).phoneNumber();
        if (phone == null || phone.isBlank()) {
            // dat_ve bắt buộc SĐT người nhận; chặn trước khi khách trả tiền
            throw new BusinessException(ErrorCode.PHONE_REQUIRED);
        }
        BookingCheckoutService.Checkout checkout =
                bookingCheckoutService.checkout(userId, showtimeId, request.promotionCode());
        BookingCheckoutResponse summary = checkout.summary();
        long amount = summary.payableAmount();
        if (amount < AppConstants.MIN_ONLINE_PAYMENT) {
            throw new BusinessException(ErrorCode.PAYMENT_AMOUNT_TOO_LOW, AppConstants.MIN_ONLINE_PAYMENT);
        }

        LocalDateTime now = LocalDateTime.now(clock);
        Payment payment = new Payment();
        payment.setUserId(userId);
        payment.setShowtimeId(showtimeId);
        payment.setPromotionId(checkout.promotionId());
        payment.setTotalAmount(BigDecimal.valueOf(summary.totalAmount()));
        payment.setAmount(BigDecimal.valueOf(amount));
        payment.setMethod(request.method());
        payment.setStatus(PaymentStatus.CHO_THANH_TOAN);
        payment.setTime(now);
        String paymentUrl = switch (request.method()) {
            case PAYPAL -> {
                PayPalClient.Order order = payPalClient.createOrder(amount);
                payment.setTransactionCode(order.id());
                yield order.approveUrl();
            }
            case VNPAY -> {
                String txnRef = UUID.randomUUID().toString().replace("-", "");
                payment.setTransactionCode(txnRef);
                yield vnPayClient.paymentUrl(txnRef, amount, now, summary.expiresAt(), clientIp);
            }
            case CASH, BANK_TRANSFER -> throw new BusinessException(ErrorCode.PAYMENT_METHOD_UNAVAILABLE);
        };
        paymentRepository.save(payment);
        return new PaymentCreateResponse(request.method(), paymentUrl, amount, summary.expiresAt());
    }

    /**
     * Khách duyệt xong trên PayPal, frontend gửi lại id order (tham số token PayPal gắn vào return URL). Hết hạn giữ
     * ghế thì không capture nên khách không bị trừ tiền. Gọi lại sau khi đã thành công thì trả kết quả cũ.
     */
    @Transactional
    public PaymentResultResponse capturePayPal(Long userId, String orderId) {
        Payment payment = paymentRepository.findByMethodAndTransactionCode(PaymentMethod.PAYPAL, orderId)
                .filter(found -> found.getUserId().equals(userId))
                .orElseThrow(() -> new BusinessException(ErrorCode.PAYMENT_NOT_FOUND));
        if (payment.getStatus() == PaymentStatus.CHO_THANH_TOAN) {
            LocalDateTime now = LocalDateTime.now(clock);
            if (!onlineBookingService.holdsStillValid(userId, payment.getShowtimeId(),
                    payment.getTotalAmount().longValue(), now)) {
                throw new BusinessException(ErrorCode.SEAT_HOLD_EXPIRED);
            }
            if (!payPalClient.capture(orderId)) {
                throw new BusinessException(ErrorCode.PAYMENT_FAILED);
            }
            complete(payment, now);
        }
        return result(payment);
    }

    /**
     * VNPAY gọi IPN (server tới server) và đưa trình duyệt về Return URL với cùng bộ tham số đã ký; cái nào tới
     * trước thì cập nhật, cái sau nhận {@code alreadyConfirmed}. Máy dev không nhận được IPN nên Return URL cũng xử lý.
     */
    @Transactional
    public VnPayOutcome handleVnPay(Map<String, String> params) {
        if (!vnPayClient.hasValidSignature(params)) {
            throw new BusinessException(ErrorCode.PAYMENT_INVALID_SIGNATURE);
        }
        Payment payment = paymentRepository
                .findByMethodAndTransactionCode(PaymentMethod.VNPAY, params.get("vnp_TxnRef"))
                .orElseThrow(() -> new BusinessException(ErrorCode.PAYMENT_NOT_FOUND));
        if (!String.valueOf(payment.getAmount().longValue() * 100).equals(params.get("vnp_Amount"))) {
            throw new BusinessException(ErrorCode.PAYMENT_AMOUNT_MISMATCH);
        }
        if (payment.getStatus() != PaymentStatus.CHO_THANH_TOAN) {
            return new VnPayOutcome(true, result(payment));
        }
        LocalDateTime now = LocalDateTime.now(clock);
        if (VnPayClient.isPaid(params)) {
            complete(payment, now);
        } else {
            payment.setStatus(PaymentStatus.THAT_BAI);
            payment.setTime(now);
        }
        return new VnPayOutcome(false, result(payment));
    }

    /** Tiền đã thu: tạo đơn; ghế đã mất (chỉ xảy ra với VNPAY) thì đánh dấu cần đối soát. */
    private void complete(Payment payment, LocalDateTime now) {
        Optional<OnlineBookingService.PaidBooking> booking = onlineBookingService.createPaidBooking(
                new OnlineBookingService.PaidOrder(payment.getUserId(), payment.getShowtimeId(),
                        payment.getPromotionId(), payment.getTotalAmount().longValue(),
                        payment.getAmount().longValue(), now));
        payment.setTime(now);
        if (booking.isPresent()) {
            payment.setBookingId(booking.get().id());
            payment.setStatus(PaymentStatus.THANH_CONG);
        } else {
            log.error("Giao dịch {} {} đã thu tiền nhưng ghế đã bị nhả hoặc đổi, cần đối soát",
                    payment.getMethod(), payment.getTransactionCode());
            payment.setStatus(PaymentStatus.CAN_DOI_SOAT);
        }
    }

    private PaymentResultResponse result(Payment payment) {
        String bookingCode = payment.getBookingId() == null ? null
                : onlineBookingService.bookingCode(payment.getBookingId());
        return new PaymentResultResponse(payment.getMethod(), payment.getStatus(), payment.getAmount().longValue(),
                bookingCode);
    }
}
