package com.cgdn.cinema.modules.movie.dto.request;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Nhóm giờ chiếu áp dụng cho một phòng chiếu cụ thể. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomScheduleItem {

    @NotNull(message = "Vui lòng chọn phòng chiếu")
    private Long phongChieuId;

    @NotEmpty(message = "Vui lòng thêm ít nhất một giờ chiếu cho phòng đã chọn")
    private List<String> lichChieu;
}
