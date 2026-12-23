package com.cgdn.cinema.modules.room.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Thêm phòng chiếu (SRS 6.12.3). Tên phòng được cắt khoảng trắng đầu/cuối trước khi kiểm tra. */
public record RoomCreateRequest(
        @NotNull(message = "Vui lòng chọn rạp.")
        Long rapId,

        @NotBlank(message = "Tên phòng chiếu không được để trống.")
        @Size(max = 50, message = "Tên phòng chiếu tối đa 50 ký tự.")
        String tenPhong,

        @NotNull(message = "Số hàng ghế không được để trống.")
        @Min(value = 1, message = "Số hàng ghế phải từ 1 đến 26.")
        @Max(value = 26, message = "Số hàng ghế phải từ 1 đến 26.")
        Integer soHang,

        @NotNull(message = "Số ghế mỗi hàng không được để trống.")
        @Min(value = 1, message = "Số ghế mỗi hàng phải từ 1 đến 50.")
        @Max(value = 50, message = "Số ghế mỗi hàng phải từ 1 đến 50.")
        Integer soGheMoiHang) {

    public RoomCreateRequest {
        tenPhong = tenPhong == null ? null : tenPhong.trim();
    }
}
