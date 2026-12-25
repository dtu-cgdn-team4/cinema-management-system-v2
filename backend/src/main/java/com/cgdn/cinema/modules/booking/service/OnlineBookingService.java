package com.cgdn.cinema.modules.booking.service;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import com.cgdn.cinema.common.enums.BookingChannel;
import com.cgdn.cinema.common.enums.BookingStatus;
import com.cgdn.cinema.common.enums.SeatStatus;
import com.cgdn.cinema.modules.booking.entity.Booking;
import com.cgdn.cinema.modules.booking.entity.SeatHold;
import com.cgdn.cinema.modules.booking.repository.BookingRepository;
import com.cgdn.cinema.modules.booking.repository.SeatHoldRepository;
import com.cgdn.cinema.modules.loyalty.service.LoyaltyService;
import com.cgdn.cinema.modules.user.dto.response.AccountProfileResponse;
import com.cgdn.cinema.modules.user.service.AccountService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tạo đơn online khi cổng thanh toán báo thành công (architecture.md, luồng đặt vé bước 6): người nhận là chủ tài
 * khoản (#56), ghế đang giữ sang DA_THANH_TOAN, cộng điểm, rồi phát {@link BookingPaidEvent} để gửi email vé QR sau
 * khi commit. Chạy trong transaction của bên thanh toán, ghế bị khóa từ lúc kiểm tra tới lúc ghi nên job nhả ghế
 * không lấy mất ghế giữa chừng.
 */
@Service
@RequiredArgsConstructor
public class OnlineBookingService {

    /** Bỏ 0, O, 1, I cho dễ đọc khi khách đọc mã cho nhân viên. */
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final SeatHoldRepository seatHoldRepository;
    private final BookingRepository bookingRepository;
    private final AccountService accountService;
    private final LoyaltyService loyaltyService;
    private final ApplicationEventPublisher events;

    /** Giao dịch đã thu tiền: tổng tiền vé, số tiền thực thu và khuyến mãi đã chốt lúc khách bấm thanh toán (#25). */
    public record PaidOrder(Long userId, Long showtimeId, Long promotionId, long totalAmount, long paidAmount,
                            LocalDateTime paidAt) {
    }

    public record PaidBooking(Long id, String code) {
    }

    /** Đơn online vừa tạo; chỉ tới tay listener khi transaction tạo đơn đã commit. */
    public record BookingPaidEvent(Long userId, String bookingCode) {
    }

    /** Ghế khách giữ còn hạn và đúng là các ghế đã chốt giá lúc bấm thanh toán; khóa chúng tới hết transaction. */
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean holdsStillValid(Long userId, Long showtimeId, long totalAmount, LocalDateTime now) {
        List<SeatHold> holds = lockMatchingHolds(userId, showtimeId, totalAmount);
        return !holds.isEmpty() && holds.stream().allMatch(hold -> hold.getExpiresAt().isAfter(now));
    }

    /**
     * Tạo đơn cho ghế khách đang giữ, kể cả ghế quá hạn mà job chưa nhả (tiền đã thu). Rỗng khi ghế đã bị nhả
     * hoặc khách đã giữ lại ghế khác (quy tắc 8).
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<PaidBooking> createPaidBooking(PaidOrder order) {
        List<SeatHold> holds = lockMatchingHolds(order.userId(), order.showtimeId(), order.totalAmount());
        if (holds.isEmpty()) {
            return Optional.empty();
        }
        AccountProfileResponse account = accountService.getProfile(order.userId());
        Booking booking = new Booking();
        booking.setCode(newBookingCode());
        booking.setUserId(order.userId());
        booking.setShowtimeId(order.showtimeId());
        booking.setChannel(BookingChannel.ONLINE);
        booking.setRecipientName(account.fullName());
        booking.setRecipientPhone(account.phoneNumber());
        booking.setRecipientEmail(account.email());
        booking.setPromotionId(order.promotionId());
        booking.setTotalAmount(BigDecimal.valueOf(order.totalAmount()));
        booking.setDiscountAmount(BigDecimal.valueOf(order.totalAmount() - order.paidAmount()));
        booking.setFinalAmount(BigDecimal.valueOf(order.paidAmount()));
        booking.setStatus(BookingStatus.DA_THANH_TOAN);
        booking.setPaidAt(order.paidAt());
        bookingRepository.save(booking);
        for (SeatHold hold : holds) {
            hold.setStatus(SeatStatus.DA_THANH_TOAN);
            hold.setBookingId(booking.getId());
            hold.setExpiresAt(null);
        }
        loyaltyService.earnForBooking(order.userId(), booking.getId(), order.paidAmount());
        events.publishEvent(new BookingPaidEvent(order.userId(), booking.getCode()));
        return Optional.of(new PaidBooking(booking.getId(), booking.getCode()));
    }

    @Transactional(readOnly = true)
    public String bookingCode(Long bookingId) {
        return bookingRepository.findById(bookingId).map(Booking::getCode).orElseThrow();
    }

    /** Rỗng khi ghế không còn, chưa chốt giá, hoặc tổng giá khác tổng đã chốt lúc thanh toán. */
    private List<SeatHold> lockMatchingHolds(Long userId, Long showtimeId, long totalAmount) {
        List<SeatHold> holds = seatHoldRepository.lockHoldsByUser(showtimeId, userId);
        boolean priced = holds.stream().map(SeatHold::getPrice).allMatch(Objects::nonNull);
        if (!priced || holds.stream().mapToLong(hold -> hold.getPrice().longValue()).sum() != totalAmount) {
            return List.of();
        }
        return holds;
    }

    public static String newBookingCode() {
        StringBuilder code = new StringBuilder("CG");
        for (int i = 0; i < 8; i++) {
            code.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
        }
        return code.toString();
    }
}
