package com.cgdn.cinema.modules.user.dto.response;

import com.cgdn.cinema.common.enums.AvatarSource;
import com.cgdn.cinema.common.enums.Role;

import java.time.LocalDateTime;

/**
 * Thông tin tóm tắt nhân viên dùng cho danh sách quản trị; luôn che một phần số CCCD.
 */
public record EmployeeSummaryResponse(
        Long id,
        String employeeCode,
        String username,
        String fullName,
        String email,
        String phoneNumber,
        String maskedCitizenId,
        String avatarUrl,
        AvatarSource avatarSource,
        Role role,
        Long cinemaId,
        String cinemaName,
        boolean googleLinked,
        Integer status,
        LocalDateTime createdAt
) {
}
