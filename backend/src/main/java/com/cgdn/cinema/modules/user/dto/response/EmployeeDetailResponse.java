package com.cgdn.cinema.modules.user.dto.response;

import com.cgdn.cinema.common.enums.AvatarSource;
import com.cgdn.cinema.common.enums.Role;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Thông tin chi tiết nhân viên dùng cho màn hình tạo/nâng cấp/sửa của quản trị viên.
 * Không bao giờ chứa mật khẩu, hash mật khẩu hay googleId thô.
 */
public record EmployeeDetailResponse(
        Long id,
        String employeeCode,
        String username,
        String fullName,
        String email,
        String phoneNumber,
        LocalDate dateOfBirth,
        String gender,
        String citizenId,
        String address,
        String avatarUrl,
        AvatarSource avatarSource,
        Role role,
        String roleCode,
        Long cinemaId,
        String cinemaName,
        boolean googleLinked,
        Integer loyaltyPoints,
        Integer status,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
