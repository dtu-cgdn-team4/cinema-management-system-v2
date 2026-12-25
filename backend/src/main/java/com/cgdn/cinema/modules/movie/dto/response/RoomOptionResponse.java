package com.cgdn.cinema.modules.movie.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** DTO phòng chiếu kèm thông tin rạp và khu vực dùng cho dropdown chọn phòng của Admin. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomOptionResponse {
    private Long id;
    private String tenPhong;
    private Long rapId;
    private String tenRap;
    private String thanhPho;
}
