package com.cgdn.cinema.modules.pricing.dto.request;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import com.cgdn.cinema.common.enums.SeatType;
import com.cgdn.cinema.common.enums.TicketPriceStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record TicketPriceRequest(
        @NotBlank @Size(max = 120) String name,
        @NotNull SeatType seatType,
        @NotBlank @Pattern(regexp = "2D|3D") String format,
        @NotEmpty @Size(max = 7) List<@NotNull @Min(1) @Max(7) Integer> applicableDays,
        @NotNull LocalTime startTime,
        @NotNull LocalTime endTime,
        @NotNull @DecimalMin(value = "0.0", inclusive = false) BigDecimal price,
        LocalDate effectiveStartDate,
        LocalDate effectiveEndDate,
        @Size(max = 1000) String condition,
        @NotNull TicketPriceStatus status) {
}
