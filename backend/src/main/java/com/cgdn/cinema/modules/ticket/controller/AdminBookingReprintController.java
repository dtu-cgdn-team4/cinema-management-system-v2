package com.cgdn.cinema.modules.ticket.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.ticket.dto.request.VerifyReprintRequest;
import com.cgdn.cinema.modules.ticket.dto.response.AdminReprintListResponse;
import com.cgdn.cinema.modules.ticket.dto.response.AdminReprintListResponse.AdminReprintItem;
import com.cgdn.cinema.modules.ticket.service.StaffBookingService;
import com.cgdn.cinema.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** REST API cho Quản trị viên theo dõi lịch sử in lại vé và xác minh cảnh báo bất thường. */
@RestController
@RequestMapping("/api/v1/admin/bookings/reprints")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Ticket Reprints", description = "Lịch sử in lại vé và cảnh báo bất thường")
public class AdminBookingReprintController {

    private final StaffBookingService service;

    public AdminBookingReprintController(StaffBookingService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Xem lịch sử in lại vé, lọc rạp/nhân viên/cảnh báo và thông tin chủ vé")
    public ApiResponse<AdminReprintListResponse> getReprintLogs(
            @AuthenticationPrincipal CustomUserDetails principal,
            @RequestParam(name = "cinemaId", required = false) Long cinemaId,
            @RequestParam(name = "staffId", required = false) Long staffId,
            @RequestParam(name = "onlyAlerts", required = false) Boolean onlyAlerts,
            @RequestParam(name = "verified", required = false) Boolean verified,
            @RequestParam(name = "keyword", required = false) String keyword,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "10") int size) {
        return ApiResponse.success(service.getAdminReprintLogs(
                principal, cinemaId, staffId, onlyAlerts, verified, keyword, page, size));
    }

    @PatchMapping("/{reprintId}/verify")
    @Operation(summary = "Đánh dấu quản trị viên đã xác minh cảnh báo in lại vé với chủ vé")
    public ApiResponse<AdminReprintItem> verifyReprintLog(
            @AuthenticationPrincipal CustomUserDetails principal,
            @PathVariable("reprintId") long reprintId,
            @Valid @RequestBody(required = false) VerifyReprintRequest request) {
        return ApiResponse.success(
                "Đã đánh dấu xác minh lịch sử in lại vé",
                service.verifyReprintLog(principal, reprintId, request));
    }
}
