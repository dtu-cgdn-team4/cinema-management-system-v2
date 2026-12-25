package com.cgdn.cinema.modules.user.dto.response;

import com.cgdn.cinema.common.enums.Role;

/** Kết quả xác nhận đúng tài khoản; thông tin định danh được che bớt trên màn tìm kiếm. */
public record CustomerLookupResponse(
        Long customerId,
        String username,
        String fullName,
        String maskedEmail,
        String maskedPhoneNumber,
        String maskedCitizenId,
        Role role,
        boolean eligible,
        String ineligibleReason,
        boolean googleLinked,
        boolean hasManagedAvatar) {
}
