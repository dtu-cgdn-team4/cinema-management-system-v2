package com.cgdn.cinema.modules.member.dto;

import com.cgdn.cinema.common.enums.Role;
import java.time.LocalDate;

public record MemberDetailResponse(
        Long id,
        String memberCode,
        String username,
        String fullName,
        String email,
        String phoneNumber,
        LocalDate dateOfBirth,
        String gender,
        String citizenId,
        String address,
        String avatarUrl,
        Role role,
        Long cinemaId,
        Integer accountStatus,
        boolean temporarilyLocked) {
}
