package com.cgdn.cinema.modules.booking.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record BookingConfirmRequest(
        @NotBlank @Size(max = 255) String recipientName,
        @NotBlank @Pattern(regexp = "^[0-9+(). -]{8,20}$") String recipientPhone,
        @NotBlank @Email @Size(max = 255) String recipientEmail,
        @Size(max = 50) String promotionCode) {
}
