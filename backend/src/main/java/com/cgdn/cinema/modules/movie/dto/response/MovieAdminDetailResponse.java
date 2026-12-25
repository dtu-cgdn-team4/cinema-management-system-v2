package com.cgdn.cinema.modules.movie.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** DTO chi tiết phim dùng cho Admin xem và đổ dữ liệu vào form chỉnh sửa. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MovieAdminDetailResponse {
    private Long id;
    private String tenPhim;
    private String posterUrl;
    private String trailerUrl;
    private String daoDien;
    private String dienVien;
    private String hangSanXuat;
    private String noiDung;
    private List<Long> theLoaiIds;
    private List<String> theLoai;
    private Integer thoiLuong;
    private String nhanTuoi;
    private LocalDate ngayKhoiChieu;
    private LocalDate ngayKetThuc;
    private String dinhDang;
    private Long phongChieuId;
    private List<LocalDateTime> lichChieu;
    private List<RoomScheduleResponse> lichChieuTheoPhong;
    private Long tongSuatChieu;
    private String trangThaiHienThi;
    private Integer trangThai;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RoomScheduleResponse {
        private Long phongChieuId;
        private List<LocalDateTime> lichChieu;
    }
}
