package com.cgdn.cinema.modules.movie.dto.request;

import com.cgdn.cinema.common.enums.AgeRating;
import java.time.LocalDate;
import java.util.List;

/** Hợp đồng chung cho dữ liệu thêm mới và cập nhật phim ở phân hệ Admin. */
public interface MovieAdminPayload {
    String getTenPhim();

    LocalDate getNgayKhoiChieu();

    LocalDate getNgayKetThuc();

    String getDienVien();

    String getHangSanXuat();

    String getDaoDien();

    Integer getThoiLuong();

    String getPhienBan();

    AgeRating getNhanTuoi();

    String getTrailerUrl();

    String getPosterUrl();

    String getNoiDung();

    List<Long> getTheLoaiIds();
}
