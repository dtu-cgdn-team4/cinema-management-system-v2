package com.cgdn.cinema.modules.employee.dto.response;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record EmployeeDetailResponse(
        Long id,
        String anhThe,
        String maNhanVien,
        String hoTen,
        String tenTaiKhoan,
        String email,
        String soDienThoai,
        LocalDate ngaySinh,
        String gioiTinh,
        String cccd,
        String diaChi,
        Long rapId,
        String tenRap,
        Integer diemTichLuy,
        String trangThaiLamViec,
        EmployeeAccountStatusResponse trangThaiTaiKhoan,
        String vaiTro,
        LocalDateTime ngayTao,
        LocalDateTime ngayCapNhat) {
}
