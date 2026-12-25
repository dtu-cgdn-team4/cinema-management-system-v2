package com.cgdn.cinema.modules.employee.dto.response;

public record EmployeeDisableResponse(
        Long id,
        EmployeeAccountStatusResponse trangThaiTaiKhoan,
        boolean phienDaThuHoi) {
}
