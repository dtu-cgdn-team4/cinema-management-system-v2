package com.cgdn.cinema.modules.booking.service;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import com.cgdn.cinema.common.enums.SeatType;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.booking.dto.request.BookingConfirmRequest;
import com.cgdn.cinema.modules.booking.dto.response.BookingCheckoutResponse;
import com.cgdn.cinema.modules.booking.entity.SeatHold;
import com.cgdn.cinema.modules.booking.repository.SeatHoldRepository;
import com.cgdn.cinema.modules.room.entity.Seat;
import com.cgdn.cinema.modules.room.service.RoomService;
import com.cgdn.cinema.modules.showtime.dto.response.ShowtimeResponse;
import com.cgdn.cinema.modules.showtime.service.ShowtimeService;
import com.cgdn.cinema.modules.pricing.service.PricingService;
import com.cgdn.cinema.modules.promotion.service.PromotionService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class BookingCheckoutService {

    private static final String CHECKOUT_KEY_PREFIX = "booking:checkout:";

    private final SeatHoldRepository seatHoldRepository;
    private final ShowtimeService showtimeService;
    private final RoomService roomService;
    private final PricingService pricingService;
    private final PromotionService promotionService;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    public BookingCheckoutResponse confirm(Long userId, Long showtimeId, BookingConfirmRequest request) {
        LocalDateTime now = LocalDateTime.now(clock);
        ShowtimeResponse showtime = showtimeService.getUpcomingShowtime(showtimeId);
        List<SeatHold> holds = seatHoldRepository.findActiveHoldsByUser(showtimeId, userId, now);
        if (holds.isEmpty()) {
            throw new BusinessException(ErrorCode.SEAT_HOLD_EXPIRED);
        }

        Map<Long, Seat> roomSeats = roomService.getSeats(showtime.room().id()).stream()
                .collect(Collectors.toMap(Seat::getId, seat -> seat));
        Map<SeatType, Long> prices = pricingService.getPricesForDay(showtime.startTime().getDayOfWeek());
        List<BookingCheckoutResponse.Seat> seats = holds.stream()
                .map(hold -> {
                    Seat seat = roomSeats.get(hold.getSeatId());
                    Long price = seat == null ? null : prices.get(seat.getType());
                    if (price == null) {
                        throw new BusinessException(ErrorCode.INVALID_REQUEST);
                    }
                    return new BookingCheckoutResponse.Seat(seat.getId(), seat.getLabel(), seat.getType(), price);
                })
                .toList();

        long total = seats.stream().mapToLong(BookingCheckoutResponse.Seat::price).sum();
        PromotionService.Discount promotion = promotionService.calculate(request.promotionCode(), now,
                showtime.startTime().getDayOfWeek().getValue(), total);
        long discount = promotion.amount();

        LocalDateTime expiresAt = holds.stream().map(SeatHold::getExpiresAt).min(LocalDateTime::compareTo)
                .orElseThrow();
        String checkoutId = UUID.randomUUID().toString();
        CheckoutSnapshot snapshot = new CheckoutSnapshot(userId, showtimeId, request.recipientName().trim(),
                request.recipientPhone().trim(), request.recipientEmail().trim(), promotion.promotionId(), total,
                discount, total - discount, expiresAt, seats);
        try {
            String json = objectMapper.writeValueAsString(snapshot);
            redisTemplate.opsForValue().set(CHECKOUT_KEY_PREFIX + checkoutId, json,
                    Duration.between(now, expiresAt));
        } catch (JsonProcessingException | DataAccessException ex) {
            throw new BusinessException(ErrorCode.SYSTEM_BUSY);
        }
        return new BookingCheckoutResponse(checkoutId, expiresAt, total, discount, total - discount, seats);
    }

    private record CheckoutSnapshot(Long userId, Long showtimeId, String recipientName, String recipientPhone,
                                    String recipientEmail, Long promotionId, long totalAmount, long discountAmount,
                                    long payableAmount, LocalDateTime expiresAt,
                                    List<BookingCheckoutResponse.Seat> seats) {
    }
}
