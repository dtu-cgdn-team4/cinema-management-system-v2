package com.cgdn.cinema.modules.room.dto.response;

import com.cgdn.cinema.common.enums.SeatType;
import java.util.List;

/** Thông tin phòng và sơ đồ ghế (SRS 6.12.2). Ghế xếp theo hàng rồi theo cột. */
public record RoomSeatsResponse(
        Long id,
        String maPhong,
        String tenPhong,
        Integer soHang,
        Integer soCot,
        List<SeatItem> seats) {

    public RoomSeatsResponse {
        seats = List.copyOf(seats);
    }

    public record SeatItem(Long id, String tenHang, Integer soGhe, Integer viTriCot, SeatType loaiGhe) {
    }
}
