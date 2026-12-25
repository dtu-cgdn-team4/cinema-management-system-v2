package com.cgdn.cinema.modules.counter.service;

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import com.cgdn.cinema.common.enums.PaymentMethod;
import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.PaymentStatus;
import com.cgdn.cinema.common.enums.SeatStatus;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.booking.dto.response.BookingCheckoutResponse;
import com.cgdn.cinema.modules.booking.entity.Booking;
import com.cgdn.cinema.modules.booking.entity.SeatHold;
import com.cgdn.cinema.modules.booking.repository.BookingRepository;
import com.cgdn.cinema.modules.booking.repository.SeatHoldRepository;
import com.cgdn.cinema.modules.booking.service.BookingCheckoutService;
import com.cgdn.cinema.modules.counter.controller.CounterBookingController.TransferConfirmation;
import com.cgdn.cinema.modules.payment.entity.Payment;
import com.cgdn.cinema.modules.payment.repository.PaymentRepository;
import com.cgdn.cinema.modules.showtime.repository.ShowtimeRepository;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.security.CustomUserDetails;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CounterTransferService {
    private final CounterBookingService counter;
    private final BookingCheckoutService checkoutService;
    private final SeatHoldRepository holds;
    private final PaymentRepository payments;
    private final BookingRepository bookings;
    private final ShowtimeRepository showtimes;
    private final EntityManager em;
    private final Clock clock;

    @Value("${app.payment.transfer.bank:}")
    private String bank;
    @Value("${app.payment.transfer.account:}")
    private String account;

    public record TransferResult(String reference, PaymentStatus status, long amount,
            LocalDateTime expiresAt, String bank, String account, String qrUrl, String bookingCode, String pdfUrl) { }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public TransferResult create(CustomUserDetails staff, Long showtimeId, String key, String promotion) {
        Long cinemaId = counter.requireStaff(staff);
        if (key == null || !key.matches("[A-Za-z0-9_-]{1,76}")) {
            throw invalid("Idempotency-Key không hợp lệ.");
        }
        String hash = hash(showtimeId + ":" + (promotion == null ? "" : promotion));
        em.find(User.class, staff.getId(), LockModeType.PESSIMISTIC_WRITE);
        List<String> previous = em.createQuery(
                "select p.transactionCode from Payment p where p.staffId = :staff and p.idempotencyKey = :key", String.class)
                .setParameter("staff", staff.getId()).setParameter("key", key).getResultList();
        if (!previous.isEmpty()) {
            Payment p = authorized(previous.get(0), staff, cinemaId);
            if (!hash.equals(p.getRequestHash())) {
                throw invalid("Khóa đã được dùng cho yêu cầu khác.");
            }
            return refresh(p, staff);
        }
        var showtime = counter.requireShowtimeAtStaffCinema(staff, showtimeId);
        requireConfig();
        List<SeatHold> locked = holds.lockHoldsByUser(showtimeId, staff.getId());
        LocalDateTime now = LocalDateTime.now(clock);
        if (locked.isEmpty() || locked.stream().anyMatch(h -> h.getExpiresAt() == null || !h.getExpiresAt().isAfter(now))) {
            throw new BusinessException(ErrorCode.SEAT_HOLD_EXPIRED);
        }
        List<Payment> pending = em.createQuery(
                "select p from Payment p where p.staffId = :staff and p.showtimeId = :show and p.status = :status",
                Payment.class).setParameter("staff", staff.getId()).setParameter("show", showtimeId)
                .setParameter("status", PaymentStatus.CHO_THANH_TOAN).getResultList();
        Set<Long> current = locked.stream().map(SeatHold::getId).collect(Collectors.toSet());
        for (Payment p : pending) {
            if (p.getHoldPrices() != null && p.getExpiresAt() != null && p.getExpiresAt().isAfter(now)
                    && snapshot(p.getHoldPrices()).keySet().stream().anyMatch(current::contains)) {
                throw invalid("Ghế đã có giao dịch chuyển khoản đang chờ.");
            }
        }
        var checkout = checkoutService.checkout(staff.getId(), showtimeId, promotion);
        var summary = checkout.summary();
        if (summary.payableAmount() <= 0) throw invalid("Số tiền chuyển khoản phải lớn hơn 0.");
        Payment p = new Payment();
        p.setStaffId(staff.getId());
        p.setCinemaId(cinemaId);
        p.setIdempotencyKey(key);
        p.setRequestHash(hash);
        String prices = locked.stream().sorted(java.util.Comparator.comparing(SeatHold::getId))
                .map(h -> h.getId() + ":" + h.getPrice().toPlainString()).collect(Collectors.joining(","));
        if (prices.length() > 2000) throw invalid("Quá nhiều ghế.");
        p.setHoldPrices(prices);
        p.setShowtimeId(showtimeId);
        p.setPromotionId(checkout.promotionId());
        p.setTotalAmount(BigDecimal.valueOf(summary.totalAmount()));
        p.setAmount(BigDecimal.valueOf(summary.payableAmount()));
        p.setMethod(PaymentMethod.BANK_TRANSFER);
        p.setTransactionCode("CT" + UUID.randomUUID().toString().replace("-", "").toUpperCase());
        p.setTransferBank(bank);
        p.setTransferAccount(account);
        p.setExpiresAt(summary.expiresAt().isBefore(showtime.startTime())
                ? summary.expiresAt() : showtime.startTime());
        if (!p.getExpiresAt().isAfter(LocalDateTime.now(clock))) {
            throw new BusinessException(ErrorCode.SEAT_HOLD_EXPIRED);
        }
        p.setTime(now);
        p.setStatus(PaymentStatus.CHO_THANH_TOAN);
        payments.saveAndFlush(p);
        return result(p);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public TransferResult status(CustomUserDetails staff, String reference) {
        return refresh(authorized(reference, staff, counter.requireStaff(staff)), staff);
    }

    private TransferResult refresh(Payment p, CustomUserDetails staff) {
        if (p.getStatus() == PaymentStatus.CHO_THANH_TOAN) {
            LocalDateTime now = LocalDateTime.now(clock);
            Map<Long, BigDecimal> prices = snapshot(p.getHoldPrices());
            boolean active = !prices.isEmpty() && prices.keySet().stream().allMatch(id -> holds.findById(id)
                    .filter(h -> validHold(p, h, staff, now, prices)).isPresent());
            if (p.getExpiresAt() == null || !p.getExpiresAt().isAfter(now) || !active || !currentShowtime(p, now)) {
                p.setStatus(PaymentStatus.THAT_BAI);
                p.setTime(now);
            }
        }
        return result(p);
    }

    private Payment authorized(String reference, CustomUserDetails staff, Long cinemaId) {
        // Keep the same staff, payment, hold lock order as creation and booking.
        em.find(User.class, staff.getId(), LockModeType.PESSIMISTIC_WRITE);
        Payment p = payments.findByMethodAndTransactionCode(PaymentMethod.BANK_TRANSFER, reference)
                .orElseThrow(() -> new BusinessException(ErrorCode.PAYMENT_NOT_FOUND));
        if (!staff.getId().equals(p.getStaffId()) || !cinemaId.equals(p.getCinemaId())) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return p;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public TransferResult confirm(CustomUserDetails staff, String reference, TransferConfirmation request) {
        Long cinemaId = counter.requireStaff(staff);
        if (request.amountReceived() == null || request.amountReceived() <= 0) {
            throw invalid("Số tiền nhận phải lớn hơn 0.");
        }
        Payment p = authorized(reference, staff, cinemaId);
        if (p.getStatus() == PaymentStatus.THAT_BAI) {
            p.setAmountReceived(BigDecimal.valueOf(request.amountReceived()));
            p.setStatus(PaymentStatus.CAN_DOI_SOAT);
            p.setTime(LocalDateTime.now(clock));
            return result(p);
        }
        if (p.getStatus() != PaymentStatus.CHO_THANH_TOAN) return result(p);
        Map<Long, BigDecimal> prices = snapshot(p.getHoldPrices());
        List<SeatHold> locked = prices.keySet().stream().sorted()
                .map(id -> em.find(SeatHold.class, id, LockModeType.PESSIMISTIC_WRITE))
                .filter(java.util.Objects::nonNull).toList();
        LocalDateTime now = LocalDateTime.now(clock);
        boolean valid = !prices.isEmpty() && locked.size() == prices.size()
                && p.getExpiresAt() != null && p.getExpiresAt().isAfter(now)
                && locked.stream().allMatch(h -> validHold(p, h, staff, now, prices))
                && locked.stream().map(SeatHold::getPrice).reduce(BigDecimal.ZERO, BigDecimal::add)
                        .compareTo(p.getTotalAmount()) == 0;
        BigDecimal received = BigDecimal.valueOf(request.amountReceived());
        p.setAmountReceived(received);
        p.setTime(now);
        if (!valid || received.compareTo(p.getAmount()) != 0) {
            p.setStatus(PaymentStatus.CAN_DOI_SOAT);
            return result(p);
        }
        // A show may have started since the QR was issued.
        if (!currentShowtime(p, now)) {
            p.setStatus(PaymentStatus.CAN_DOI_SOAT);
            return result(p);
        }
        long total = p.getTotalAmount().longValueExact();
        long due = p.getAmount().longValueExact();
        var summary = new BookingCheckoutResponse(p.getExpiresAt(), total, total - due, due, null, null, List.of());
        var checkout = new BookingCheckoutService.Checkout(summary, p.getPromotionId());
        Booking booking = counter.createPaidBooking(staff, p.getShowtimeId(), locked, checkout,
                request.customerPhone(), request.customerName(), now);
        p.setBookingId(booking.getId());
        p.setUserId(booking.getUserId());
        p.setStatus(PaymentStatus.THANH_CONG);
        return result(p);
    }

    private TransferResult result(Payment p) {
        String code = p.getBookingId() == null ? null : bookings.findById(p.getBookingId())
                .orElseThrow(() -> new BusinessException(ErrorCode.BOOKING_NOT_FOUND)).getCode();
        String qr = null;
        if (p.getStatus() == PaymentStatus.CHO_THANH_TOAN) {
            qr = "https://vietqr.app/img?acc=" + enc(p.getTransferAccount()) + "&bank=" + enc(p.getTransferBank())
                    + "&amount=" + p.getAmount().longValueExact() + "&des=" + enc(p.getTransactionCode());
        }
        return new TransferResult(p.getTransactionCode(), p.getStatus(), p.getAmount().longValueExact(),
                p.getExpiresAt(), qr == null ? null : p.getTransferBank(), qr == null ? null : p.getTransferAccount(), qr, code,
                code == null ? null : "/api/v1/staff/bookings/" + code + "/pdf");
    }

    private boolean currentShowtime(Payment p, LocalDateTime now) {
        return showtimes.findUpcomingById(p.getShowtimeId(), now, AppConstants.STATUS_ACTIVE)
                .filter(s -> s.getRoom().getCinema().getId().equals(p.getCinemaId()))
                .map(s -> {
                    if (p.getExpiresAt() != null && s.getStartTime().isBefore(p.getExpiresAt())) {
                        p.setExpiresAt(s.getStartTime());
                    }
                    return true;
                }).orElse(false);
    }

    private void requireConfig() {
        if (bank == null || !bank.matches("[A-Za-z0-9]{2,20}")
                || account == null || !account.matches("[0-9]{4,30}")) {
            throw new BusinessException(ErrorCode.PAYMENT_METHOD_UNAVAILABLE, "Chưa cấu hình ngân hàng và tài khoản nhận.");
        }
    }

    private static Map<Long, BigDecimal> snapshot(String prices) {
        if (prices == null || prices.isBlank()) return Map.of();
        return Arrays.stream(prices.split(",")).collect(Collectors.toMap(
                s -> Long.valueOf(s.substring(0, s.indexOf(':'))),
                s -> new BigDecimal(s.substring(s.indexOf(':') + 1))));
    }

    private static boolean validHold(Payment p, SeatHold hold, CustomUserDetails staff,
            LocalDateTime now, Map<Long, BigDecimal> prices) {
        BigDecimal price = prices.get(hold.getId());
        return p.getShowtimeId().equals(hold.getShowtimeId())
                && staff.getId().equals(hold.getUserId()) && hold.getStatus() == SeatStatus.DANG_GIU
                && hold.getExpiresAt() != null && hold.getExpiresAt().isAfter(now)
                && hold.getPrice() != null && price != null && price.compareTo(hold.getPrice()) == 0;
    }

    private static String hash(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String enc(String value) { return URLEncoder.encode(value, StandardCharsets.UTF_8); }
    private static BusinessException invalid(String message) {
        return new BusinessException(ErrorCode.INVALID_REQUEST, message);
    }
}
