package com.cgdn.cinema.modules.movie.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/** DTO hiển thị các suất chiếu đã có trong một phòng chiếu để Admin tránh xếp trùng giờ. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomShowtimeSlotResponse {
    private Long id;
    private Long phimId;
    private String tenPhim;
    private LocalDateTime batDau;
    private LocalDateTime ketThuc;
}
