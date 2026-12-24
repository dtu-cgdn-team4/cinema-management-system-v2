package com.cgdn.cinema.modules.booking.service;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import com.cgdn.cinema.common.enums.SeatType;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.booking.dto.request.BookingConfirmRequest;
import com.cgdn.cinema.modules.booking.dto.response.BookingCheckoutResponse;
import com.cgdn.cinema.modules.booking.entity.SeatHold;
import com.cgdn.cinema.modules.booking.repository.SeatHoldRepository;
import com.cgdn.cinema.modules.pricing.service.PricingService;
import com.cgdn.cinema.modules.promotion.service.PromotionService;
import com.cgdn.cinema.modules.room.entity.Seat;
import com.cgdn.cinema.modules.room.service.RoomService;
import com.cgdn.cinema.modules.showtime.dto.response.ShowtimeResponse;
import com.cgdn.cinema.modules.showtime.service.ShowtimeService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Khách bấm xác nhận thanh toán (architecture.md, luồng đặt vé bước 5): chốt giá từng ghế vào ghe_suat_chieu.gia
 * và tính khuyến mãi tại thời điểm này (#25). Bấm lại trong hạn giữ ghế thì chốt lại theo lần bấm mới.
 * Khuyến mãi đã chốt lưu ở giao dịch thanh toán (thanh_toan) tới khi cổng báo thành công (PaymentService).
 */
@Service
@RequiredArgsConstructor
public class BookingCheckoutService {

    private final SeatHoldRepository seatHoldRepository;
    private final ShowtimeService showtimeService;
    private final RoomService roomService;
    private final PricingService pricingService;
    private final PromotionService promotionService;
    private final Clock clock;

    /** Kết quả chốt giá; promotionId để thanh toán ghi khuyến mãi vào đơn. */
    public record Checkout(BookingCheckoutResponse summary, Long promotionId) {
    }

    @Transactional
    public BookingCheckoutResponse confirm(Long userId, Long showtimeId, BookingConfirmRequest request) {
        return checkout(userId, showtimeId, request.promotionCode()).summary();
    }

    /** Khách bấm thanh toán cũng chốt lại giá và khuyến mãi theo lần bấm đó (#25). */
    @Transactional
    public Checkout checkout(Long userId, Long showtimeId, String promotionCode) {
        LocalDateTime now = LocalDateTime.now(clock);
        ShowtimeResponse showtime = showtimeService.getUpcomingShowtime(showtimeId);
        List<SeatHold> holds = seatHoldRepository.findActiveHoldsByUser(showtimeId, userId, now);
        if (holds.isEmpty()) {
            throw new BusinessException(ErrorCode.SEAT_HOLD_EXPIRED);
        }

        Map<Long, Seat> roomSeats = roomService.getSeats(showtime.room().id()).stream()
                .collect(Collectors.toMap(Seat::getId, Function.identity()));
        DayOfWeek showDay = showtime.startTime().getDayOfWeek();
        Map<SeatType, Long> prices = pricingService.getPricesForShowtime(showtime.startTime(), showtime.format());
        List<BookingCheckoutResponse.Seat> seats = new ArrayList<>();
        for (SeatHold hold : holds) {
            Seat seat = roomSeats.get(hold.getSeatId());
            Long price = prices.get(seat.getType());
            if (price == null) {
                // Bảng giá thiếu dòng: lỗi cấu hình, trả 500 chứ không đổ lỗi cho khách
                throw new IllegalStateException("Bảng giá thiếu giá " + seat.getType() + " cho " + showDay);
            }
            hold.setPrice(BigDecimal.valueOf(price));
            seats.add(new BookingCheckoutResponse.Seat(seat.getId(), seat.getLabel(), seat.getType(), price));
        }

        long total = seats.stream().mapToLong(BookingCheckoutResponse.Seat::price).sum();
        PromotionService.Discount promotion = promotionService.calculate(promotionCode, now, showDay, total);
        LocalDateTime expiresAt = holds.stream().map(SeatHold::getExpiresAt).min(LocalDateTime::compareTo)
                .orElseThrow();
        return new Checkout(new BookingCheckoutResponse(expiresAt, total, promotion.amount(),
                total - promotion.amount(), promotion.code(), promotion.title(), seats), promotion.promotionId());
    }
}
