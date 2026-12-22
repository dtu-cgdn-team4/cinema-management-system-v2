package com.cgdn.cinema.modules.counter.service;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import com.cgdn.cinema.common.enums.BookingChannel;
import com.cgdn.cinema.common.enums.BookingStatus;
import com.cgdn.cinema.common.enums.PaymentMethod;
import com.cgdn.cinema.common.enums.PaymentStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.common.enums.SeatStatus;
import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.booking.dto.request.SeatHoldRequest;
import com.cgdn.cinema.modules.booking.dto.response.BookingCheckoutResponse;
import com.cgdn.cinema.modules.booking.dto.response.SeatHoldResponse;
import com.cgdn.cinema.modules.booking.dto.response.SeatMapResponse;
import com.cgdn.cinema.modules.booking.entity.Booking;
import com.cgdn.cinema.modules.booking.entity.SeatHold;
import com.cgdn.cinema.modules.booking.repository.BookingRepository;
import com.cgdn.cinema.modules.booking.repository.SeatHoldRepository;
import com.cgdn.cinema.modules.booking.service.BookingCheckoutService;
import com.cgdn.cinema.modules.booking.service.OnlineBookingService;
import com.cgdn.cinema.modules.booking.service.SeatHoldService;
import com.cgdn.cinema.modules.booking.service.SeatMapService;
import com.cgdn.cinema.modules.counter.controller.CounterBookingController.CashPaymentRequest;
import com.cgdn.cinema.modules.counter.controller.CounterBookingController.CashSale;
import com.cgdn.cinema.modules.counter.controller.CounterBookingController.CustomerLookup;
import com.cgdn.cinema.modules.payment.entity.Payment;
import com.cgdn.cinema.modules.payment.repository.PaymentRepository;
import com.cgdn.cinema.modules.showtime.dto.response.ShowtimeResponse;
import com.cgdn.cinema.modules.showtime.service.ShowtimeService;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import com.cgdn.cinema.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CounterBookingService {

    private final ShowtimeService showtimeService;
    private final SeatMapService seatMapService;
    private final SeatHoldService seatHoldService;
    private final SeatHoldRepository seatHoldRepository;
    private final BookingCheckoutService checkoutService;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;
    private final Clock clock;
    private final EntityManager entityManager;

    public List<ShowtimeResponse> showtimes(CustomUserDetails staff, Long movieId, LocalDate date) {
        Long cinemaId = requireStaff(staff);
        return showtimeService.getUpcomingShowtimes(movieId, cinemaId, date);
    }

    public SeatMapResponse seatMap(CustomUserDetails staff, Long showtimeId) {
        requireShowtimeAtStaffCinema(staff, showtimeId);
        return seatMapService.getSeatMap(showtimeId);
    }

    public SeatHoldResponse hold(CustomUserDetails staff, Long showtimeId, SeatHoldRequest request) {
        requireShowtimeAtStaffCinema(staff, showtimeId);
        return seatHoldService.hold(staff.getId(), showtimeId, request);
    }

    public BookingCheckoutResponse checkout(CustomUserDetails staff, Long showtimeId, String promotionCode) {
        requireShowtimeAtStaffCinema(staff, showtimeId);
        return checkoutService.checkout(staff.getId(), showtimeId, promotionCode).summary();
    }

    @Transactional(readOnly = true)
    public CustomerLookup findCustomer(CustomUserDetails staff, String phone) {
        requireStaff(staff);
        if (phone == null || !phone.matches("\\+?[0-9]{9,15}")) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "Số điện thoại không hợp lệ.");
        }
        return findActiveCustomer(phone)
                .map(user -> new CustomerLookup(user.getId(), user.getFullName(), user.getPhoneNumber()))
                .orElse(null);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CashSale payCash(CustomUserDetails staff, Long showtimeId, String idempotencyKey,
                            CashPaymentRequest request) {
        requireShowtimeAtStaffCinema(staff, showtimeId);
        String transactionCode = transactionCode(staff, idempotencyKey);

        // Hai request của cùng nhân viên có thể cùng đến trước khi payment đầu tiên được ghi.
        // Khóa bản ghi nhân viên tạo thứ tự xử lý ổn định trước khi khóa các ghế giữ. READ_COMMITTED
        // bảo đảm request chờ khóa sẽ nhìn thấy payment vừa commit và có thể replay kết quả đó.
        entityManager.find(User.class, staff.getId(), LockModeType.PESSIMISTIC_WRITE);
        var existingPayment = paymentRepository.findByMethodAndTransactionCode(PaymentMethod.CASH, transactionCode);
        if (existingPayment.isPresent()) {
            return replay(existingPayment.get());
        }

        // Giữ ghế vẫn do luồng SeatHold/RabbitMQ hiện có tạo. Khóa tất cả ghế của nhân viên trong
        // suất này để không thể vừa thu tiền vừa bị request khác thay đổi trạng thái ghế.
        List<SeatHold> holds = seatHoldRepository.lockHoldsByUser(showtimeId, staff.getId());
        if (holds.isEmpty()) {
            // Request lặp có thể đi vào đúng lúc request đầu vừa commit. Kiểm tra lại idempotency
            // trước khi báo hết hạn để trả kết quả cũ thay vì khiến client tưởng giao dịch thất bại.
            return paymentRepository.findByMethodAndTransactionCode(PaymentMethod.CASH, transactionCode)
                    .map(this::replay)
                    .orElseThrow(() -> new BusinessException(ErrorCode.SEAT_HOLD_EXPIRED));
        }

        LocalDateTime now = LocalDateTime.now(clock);
        if (holds.stream().anyMatch(hold -> hold.getExpiresAt() == null || !hold.getExpiresAt().isAfter(now))) {
            throw new BusinessException(ErrorCode.SEAT_HOLD_EXPIRED);
        }

        // Checkout là nguồn giá duy nhất. Không nhận tổng tiền hay tiền giảm do client tự gửi.
        BookingCheckoutService.Checkout checkout = checkoutService.checkout(
                staff.getId(), showtimeId, request.promotionCode());
        BookingCheckoutResponse priced = checkout.summary();
        long due = priced.payableAmount();
        if (request.amountReceived() < due) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "Khách đưa thiếu tiền. Cần thu " + due + " đồng.");
        }

        // Không tìm thấy khách hoặc không gửi số điện thoại thì ghi nhận khách vãng lai. Nếu tìm
        // thấy khách đang hoạt động, thông tin nhận vé được lấy từ hồ sơ server thay vì tin client.
        Booking booking = createPaidBooking(staff, showtimeId, holds, checkout,
                request.customerPhone(), request.customerName(), now);
        Payment payment = new Payment();
        payment.setBookingId(booking.getId());
        payment.setUserId(booking.getUserId());
        payment.setShowtimeId(showtimeId);
        payment.setPromotionId(checkout.promotionId());
        payment.setTotalAmount(BigDecimal.valueOf(priced.totalAmount()));
        payment.setAmount(BigDecimal.valueOf(due));
        payment.setAmountReceived(BigDecimal.valueOf(request.amountReceived()));
        payment.setChangeAmount(BigDecimal.valueOf(request.amountReceived() - due));
        payment.setMethod(PaymentMethod.CASH);
        payment.setTransactionCode(transactionCode);
        payment.setStatus(PaymentStatus.THANH_CONG);
        payment.setTime(now);
        paymentRepository.saveAndFlush(payment);
        return new CashSale(booking.getCode(), priced.totalAmount(), priced.discountAmount(), due,
                request.amountReceived(), request.amountReceived() - due, pdfUrl(booking));
    }

    /** Called within the caller's transaction after locking and validating the holds. */
    Booking createPaidBooking(CustomUserDetails staff, Long showtimeId, List<SeatHold> holds,
            BookingCheckoutService.Checkout checkout, String phone, String name, LocalDateTime now) {
        BookingCheckoutResponse priced = checkout.summary();
        long due = priced.payableAmount();
        User customer = findActiveCustomer(phone).orElse(null);
        Booking booking = new Booking();
        booking.setCode(OnlineBookingService.newBookingCode());
        booking.setUserId(customer == null ? null : customer.getId());
        booking.setShowtimeId(showtimeId);
        booking.setChannel(BookingChannel.TAI_QUAY);
        booking.setStaffId(staff.getId());
        booking.setRecipientName(customer == null ? name : customer.getFullName());
        booking.setRecipientPhone(customer == null ? blankToNull(phone) : customer.getPhoneNumber());
        booking.setRecipientEmail(customer == null ? null : customer.getEmail());
        booking.setPromotionId(checkout.promotionId());
        booking.setTotalAmount(BigDecimal.valueOf(priced.totalAmount()));
        booking.setDiscountAmount(BigDecimal.valueOf(priced.discountAmount()));
        booking.setFinalAmount(BigDecimal.valueOf(due));
        booking.setStatus(BookingStatus.DA_THANH_TOAN);
        booking.setPaidAt(now);
        bookingRepository.saveAndFlush(booking);

        // Đơn và ghế thuộc cùng transaction. Nếu ghi payment lỗi, transaction rollback sẽ hoàn lại
        // trạng thái ghế giữ và hủy insert đơn, tránh tạo đơn chưa thanh toán hoặc bán ghế nửa chừng.
        for (SeatHold hold : holds) {
            hold.setStatus(SeatStatus.DA_THANH_TOAN);
            hold.setBookingId(booking.getId());
            hold.setExpiresAt(null);
        }
        return booking;
    }

    private CashSale replay(Payment payment) {
        Booking booking = bookingRepository.findById(payment.getBookingId())
                .orElseThrow(() -> new BusinessException(ErrorCode.PAYMENT_NOT_FOUND));
        return new CashSale(booking.getCode(), payment.getTotalAmount().longValue(),
                payment.getTotalAmount().longValue() - payment.getAmount().longValue(),
                payment.getAmount().longValue(), payment.getAmountReceived().longValue(),
                payment.getChangeAmount().longValue(), pdfUrl(booking));
    }

    private Optional<User> findActiveCustomer(String phone) {
        if (phone == null || phone.isBlank()) {
            return Optional.empty();
        }
        return userRepository.findByPhoneNumber(phone.trim())
                .filter(user -> user.getRole() == Role.KHACH_HANG
                        && Integer.valueOf(RecordStatus.ACTIVE.getCode()).equals(user.getStatus()));
    }

    private String pdfUrl(Booking booking) {
        return "/api/v1/staff/bookings/" + booking.getCode() + "/pdf";
    }

    ShowtimeResponse requireShowtimeAtStaffCinema(CustomUserDetails staff, Long showtimeId) {
        Long cinemaId = requireStaff(staff);
        ShowtimeResponse showtime = showtimeService.getUpcomingShowtime(showtimeId);
        if (!cinemaId.equals(showtime.cinemaId())) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return showtime;
    }

    Long requireStaff(CustomUserDetails staff) {
        if (staff == null || staff.getRole() != Role.NHAN_VIEN || staff.getCinemaId() == null) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return staff.getCinemaId();
    }

    private static String transactionCode(CustomUserDetails staff, String key) {
        if (key == null || !key.matches("[A-Za-z0-9_-]{1,76}")) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "Idempotency-Key không hợp lệ.");
        }
        return "POS-" + staff.getId() + "-" + key;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
