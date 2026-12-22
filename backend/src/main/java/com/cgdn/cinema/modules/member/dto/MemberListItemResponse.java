package com.cgdn.cinema.modules.member.dto;

public record MemberListItemResponse(
        Long id,
        String memberCode,
        String username,
        String fullName,
        String maskedCitizenId,
        String email,
        String phoneNumber,
        String address,
        Integer accountStatus,
        boolean temporarilyLocked) {
}
