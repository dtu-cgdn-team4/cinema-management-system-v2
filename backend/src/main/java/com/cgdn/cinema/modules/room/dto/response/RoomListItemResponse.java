package com.cgdn.cinema.modules.room.dto.response;

/** Một dòng danh sách phòng chiếu; cũng là dữ liệu trả về khi thêm phòng thành công. */
public record RoomListItemResponse(
        Long id,
        String maPhong,
        String tenPhong,
        Long rapId,
        String tenRap,
        Integer soHang,
        Integer soCot,
        int tongSoGhe) {
}
