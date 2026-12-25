package com.cgdn.cinema.modules.employee.dto.response;

public record EmployeeTransitionResponse(
        Long id,
        String trangThaiLamViec,
        String vaiTro,
        boolean phienDaThuHoi) {
}
