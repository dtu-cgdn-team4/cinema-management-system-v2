package com.cgdn.cinema.modules.ticket.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingDetailResponse;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatusFilter;
import com.cgdn.cinema.modules.ticket.service.StaffBookingService;
import com.cgdn.cinema.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Locale;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** REST API cho nhân viên rạp tra cứu danh sách và chi tiết đơn đặt vé (6.10.1.1). */
@RestController
@RequestMapping("/api/v1/staff/bookings")
@PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
@Tag(name = "Staff Booking", description = "Tra cứu, lọc trạng thái và đối chiếu mã QR đơn đặt vé")
public class StaffBookingController {

    private final StaffBookingService service;

    public StaffBookingController(StaffBookingService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Tra cứu, lọc trạng thái và phân trang danh sách đơn đặt vé theo rạp")
    public ApiResponse<StaffBookingListResponse> getBookings(
            @AuthenticationPrincipal CustomUserDetails principal,
            @RequestParam(name = "keyword", required = false) String keyword,
            @RequestParam(name = "status", defaultValue = "ALL") String status,
            @RequestParam(name = "cinemaId", required = false) Long cinemaId,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "10") int size) {
        return ApiResponse.success(
                service.getBookings(
                        principal, keyword, parseStatusFilter(status), cinemaId, page, size));
    }

    @GetMapping("/{bookingCode}")
    @Operation(summary = "Xem chi tiết đơn đặt vé để đối chiếu QR và kiểm tra thông tin vé")
    public ApiResponse<StaffBookingDetailResponse> getBookingDetail(
            @AuthenticationPrincipal CustomUserDetails principal,
            @PathVariable("bookingCode") String bookingCode,
            @RequestParam(name = "source", required = false) String source) {
        return ApiResponse.success(service.getBookingDetail(principal, bookingCode, source));
    }

    private PickupStatusFilter parseStatusFilter(String raw) {
        if (raw == null || raw.isBlank()) {
            return PickupStatusFilter.ALL;
        }
        try {
            return PickupStatusFilter.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    "Trạng thái lọc phải là ALL, PENDING, COLLECTED hoặc EXPIRED.");
        }
    }
}
