package com.cgdn.cinema.modules.employee.dto.response;

public record EmployeeListItemResponse(
        Long id,
        String anhThe,
        String maNhanVien,
        String hoTen,
        String tenTaiKhoan,
        String email,
        String soDienThoai,
        String trangThaiLamViec,
        EmployeeAccountStatusResponse trangThaiTaiKhoan,
        String vaiTro) {
}
