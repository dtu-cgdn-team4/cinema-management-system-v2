package com.cgdn.cinema.modules.loyalty.controller;

import com.cgdn.cinema.common.enums.PointType;
import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.loyalty.dto.response.PointHistoryResponse;
import com.cgdn.cinema.modules.loyalty.service.LoyaltyService;
import com.cgdn.cinema.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Trang Lịch sử điểm của tài khoản đang đăng nhập (SRS 6.4.3). */
@RestController
@RequestMapping("/api/v1/account/me/point-histories")
@RequiredArgsConstructor
public class PointHistoryController {

    private final LoyaltyService loyaltyService;

    @Operation(summary = "Lịch sử cộng điểm (CONG) hoặc sử dụng điểm (DOI) từ fromDate đến hết toDate")
    @GetMapping
    public ApiResponse<List<PointHistoryResponse>> getHistories(
            @AuthenticationPrincipal CustomUserDetails user,
            @RequestParam PointType type,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return ApiResponse.success(loyaltyService.getHistories(user.getId(), type, fromDate, toDate));
    }
}
