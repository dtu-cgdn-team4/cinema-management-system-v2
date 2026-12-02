package com.cgdn.cinema.modules.booking.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.booking.dto.request.BookingConfirmRequest;
import com.cgdn.cinema.modules.booking.dto.response.BookingCheckoutResponse;
import com.cgdn.cinema.modules.booking.service.BookingCheckoutService;
import com.cgdn.cinema.security.CustomUserDetails;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/showtimes/{showtimeId}/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingCheckoutService bookingCheckoutService;

    @PostMapping("/confirm")
    public ApiResponse<BookingCheckoutResponse> confirm(
            @PathVariable Long showtimeId,
            @AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody BookingConfirmRequest request) {
        return ApiResponse.success(bookingCheckoutService.confirm(user.getId(), showtimeId, request));
    }
}
