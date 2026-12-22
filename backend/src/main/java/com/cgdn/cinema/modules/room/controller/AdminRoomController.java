package com.cgdn.cinema.modules.room.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.room.dto.request.RoomCreateRequest;
import com.cgdn.cinema.modules.room.dto.request.SeatTypeUpdateRequest;
import com.cgdn.cinema.modules.room.dto.response.RoomListItemResponse;
import com.cgdn.cinema.modules.room.dto.response.RoomSeatsResponse;
import com.cgdn.cinema.modules.room.service.RoomAdminService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Quản lý phòng chiếu cho Admin (SRS 6.12). SecurityConfig đã giới hạn /api/v1/admin/** cho ADMIN. */
@RestController
@RequestMapping("/api/v1/admin/rooms")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin - Phòng chiếu")
public class AdminRoomController {

    private static final String CREATED_MESSAGE = "Thêm phòng chiếu thành công";

    private final RoomAdminService roomAdminService;

    @GetMapping
    @Operation(summary = "Danh sách phòng chiếu đang hoạt động, tìm theo tên/mã phòng và rạp")
    public ApiResponse<List<RoomListItemResponse>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long rapId) {
        return ApiResponse.success(roomAdminService.search(keyword, rapId));
    }

    @GetMapping("/{id}/seats")
    @Operation(summary = "Chi tiết phòng chiếu và sơ đồ ghế")
    public ApiResponse<RoomSeatsResponse> seats(@PathVariable Long id) {
        return ApiResponse.success(roomAdminService.getSeats(id));
    }

    @PutMapping("/{id}/seats")
    @Operation(summary = "Đổi loại ghế thường/VIP của các ghế được chọn")
    public ApiResponse<RoomSeatsResponse> updateSeats(
            @PathVariable Long id, @Valid @RequestBody SeatTypeUpdateRequest request) {
        return ApiResponse.success(roomAdminService.updateSeatTypes(id, request));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Thêm phòng chiếu và khởi tạo toàn bộ ghế thường")
    public ApiResponse<RoomListItemResponse> create(@Valid @RequestBody RoomCreateRequest request) {
        return ApiResponse.success(HttpStatus.CREATED.value(), CREATED_MESSAGE, roomAdminService.create(request));
    }
}
