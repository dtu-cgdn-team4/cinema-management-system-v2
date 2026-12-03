package com.cgdn.cinema.modules.employee.repository;

public record EmployeeListRow(
        Long id,
        String avatarUrl,
        String fullName,
        String username,
        String email,
        String phoneNumber,
        String role,
        int accountStatus,
        boolean locked) {
}
