package com.cgdn.cinema.modules.ticket.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Yêu cầu in lại vé có bắt buộc lý do. */
public record ReprintTicketRequest(
        @NotBlank(message = "Vui lòng chọn lý do in lại vé.")
        String reasonCode,
        @Size(max = 500, message = "Ghi chú lý do tối đa 500 ký tự.")
        String reasonDetail) {
}
