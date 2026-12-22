package com.cgdn.cinema.modules.room.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.room.dto.response.RoomListItemResponse;
import com.cgdn.cinema.modules.room.service.RoomAdminService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Quản lý phòng chiếu cho Admin (SRS 6.12). SecurityConfig đã giới hạn /api/v1/admin/** cho ADMIN. */
@RestController
@RequestMapping("/api/v1/admin/rooms")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin - Phòng chiếu")
public class AdminRoomController {

    private final RoomAdminService roomAdminService;

    @GetMapping
    @Operation(summary = "Danh sách phòng chiếu đang hoạt động, tìm theo tên/mã phòng và rạp")
    public ApiResponse<List<RoomListItemResponse>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long rapId) {
        return ApiResponse.success(roomAdminService.search(keyword, rapId));
    }
}
