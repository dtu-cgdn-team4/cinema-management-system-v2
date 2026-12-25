package com.cgdn.cinema.modules.ticket.dto.request;

import jakarta.validation.constraints.Size;

/** Yêu cầu đánh dấu Admin đã xác minh cảnh báo in lại vé. */
public record VerifyReprintRequest(
        @Size(max = 500, message = "Ghi chú xác minh tối đa 500 ký tự.")
        String note) {
}
