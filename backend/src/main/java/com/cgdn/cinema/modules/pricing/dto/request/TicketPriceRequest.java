package com.cgdn.cinema.modules.pricing.dto.request;

import java.math.BigDecimal;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

public record TicketPriceRequest(
        @NotNull @DecimalMin("1000") @Digits(integer = 12, fraction = 0) BigDecimal price) {
}
