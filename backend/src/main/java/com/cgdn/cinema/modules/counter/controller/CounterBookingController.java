package com.cgdn.cinema.modules.counter.controller;

import java.time.LocalDate;
import java.util.List;
import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.booking.dto.request.SeatHoldRequest;
import com.cgdn.cinema.modules.booking.dto.response.BookingCheckoutResponse;
import com.cgdn.cinema.modules.booking.dto.response.SeatHoldResponse;
import com.cgdn.cinema.modules.booking.dto.response.SeatMapResponse;
import com.cgdn.cinema.modules.counter.service.CounterBookingService;
import com.cgdn.cinema.modules.counter.service.CounterTransferService;
import com.cgdn.cinema.modules.showtime.dto.response.ShowtimeResponse;
import com.cgdn.cinema.security.CustomUserDetails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/counter")
@PreAuthorize("hasRole('STAFF')")
public class CounterBookingController {

    private final CounterBookingService service;
    private final CounterTransferService transfers;

    public CounterBookingController(CounterBookingService service, CounterTransferService transfers) {
        this.service = service;
        this.transfers = transfers;
    }

    @PostMapping("/showtimes/{showtimeId}/transfer-payment")
    public ApiResponse<CounterTransferService.TransferResult> transfer(
            @AuthenticationPrincipal CustomUserDetails staff, @PathVariable Long showtimeId,
            @RequestHeader("Idempotency-Key") String key, @Valid @RequestBody TransferRequest request) {
        return ApiResponse.success(transfers.create(staff, showtimeId, key, request.promotionCode()));
    }

    @PostMapping("/transfer-payments/{reference}/confirm")
    public ApiResponse<CounterTransferService.TransferResult> confirmTransfer(
            @AuthenticationPrincipal CustomUserDetails staff, @PathVariable String reference,
            @Valid @RequestBody TransferConfirmation request) {
        return ApiResponse.success(transfers.confirm(staff, reference, request));
    }

    @GetMapping("/transfer-payments/{reference}")
    public ApiResponse<CounterTransferService.TransferResult> transferStatus(
            @AuthenticationPrincipal CustomUserDetails staff, @PathVariable String reference) {
        return ApiResponse.success(transfers.status(staff, reference));
    }

    public record TransferRequest(String promotionCode) { }
    public record TransferConfirmation(
            @NotNull @Positive @Max(999_999_999_999L) Long amountReceived,
            @Pattern(regexp = "\\+?[0-9]{9,15}") @Size(max = 20) String customerPhone,
            @Size(max = 255) String customerName) { }

    @GetMapping("/movies/{movieId}/showtimes")
    public ApiResponse<List<ShowtimeResponse>> showtimes(
            @AuthenticationPrincipal CustomUserDetails staff,
            @PathVariable Long movieId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ApiResponse.success(service.showtimes(staff, movieId, date));
    }

    @GetMapping("/showtimes/{showtimeId}/seats")
    public ApiResponse<SeatMapResponse> seats(
            @AuthenticationPrincipal CustomUserDetails staff, @PathVariable Long showtimeId) {
        return ApiResponse.success(service.seatMap(staff, showtimeId));
    }

    @PostMapping("/showtimes/{showtimeId}/holds")
    public ApiResponse<SeatHoldResponse> hold(
            @AuthenticationPrincipal CustomUserDetails staff,
            @PathVariable Long showtimeId,
            @Valid @RequestBody SeatHoldRequest request) {
        return ApiResponse.success(service.hold(staff, showtimeId, request));
    }

    @PostMapping("/showtimes/{showtimeId}/checkout")
    public ApiResponse<BookingCheckoutResponse> checkout(
            @AuthenticationPrincipal CustomUserDetails staff,
            @PathVariable Long showtimeId,
            @RequestParam(required = false) String promotionCode) {
        return ApiResponse.success(service.checkout(staff, showtimeId, promotionCode));
    }

    @GetMapping("/customers")
    public ApiResponse<CustomerLookup> customer(
            @AuthenticationPrincipal CustomUserDetails staff, @RequestParam String phone) {
        return ApiResponse.success(service.findCustomer(staff, phone));
    }

    /**
     * Thông tin khách được nhận từ client khi thu tiền. Các trường tổng tiền/giảm giá không nằm
     * trong request vì giá cuối cùng phải được tính lại từ lượt giữ, giá ghế và khuyến mãi ở server.
     */
    @PostMapping("/showtimes/{showtimeId}/cash-payment")
    public ApiResponse<CashSale> cashPayment(
            @AuthenticationPrincipal CustomUserDetails staff,
            @PathVariable Long showtimeId,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody CashPaymentRequest request) {
        return ApiResponse.success(service.payCash(staff, showtimeId, idempotencyKey, request));
    }

    public record CustomerLookup(Long id, String fullName, String phoneNumber) { }

    public record CashPaymentRequest(
            String promotionCode,
            @Pattern(regexp = "\\+?[0-9]{9,15}") @Size(max = 20) String customerPhone,
            @Size(max = 255) String customerName,
            @NotNull @PositiveOrZero @Max(999_999_999_999L) Long amountReceived) { }

    public record CashSale(
            String bookingCode,
            long totalAmount,
            long discountAmount,
            long amountDue,
            long amountReceived,
            long changeAmount,
            String pdfUrl) { }
}
