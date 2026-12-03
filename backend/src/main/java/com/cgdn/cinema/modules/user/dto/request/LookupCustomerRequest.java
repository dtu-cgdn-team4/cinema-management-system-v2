package com.cgdn.cinema.modules.user.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Tra cứu chính xác tài khoản trước khi chuyển khách hàng thành nhân viên. */
public record LookupCustomerRequest(
        @NotBlank(message = "Vui lòng nhập email, số điện thoại hoặc username.")
        @Size(max = 254, message = "Thông tin tìm kiếm quá dài.")
        String identifier) {
}
