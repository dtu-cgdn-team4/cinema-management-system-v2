package com.cgdn.cinema.modules.room.dto.request;

import com.cgdn.cinema.common.enums.SeatType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Đổi loại ghế (thường/VIP) của các ghế được chọn trong một phòng (SRS 6.12.2). */
public record SeatTypeUpdateRequest(
        @NotEmpty(message = "Vui lòng chọn ít nhất một ghế để thay đổi.")
        @Size(max = 1300, message = "Số ghế thay đổi vượt quá giới hạn.")
        List<@NotNull(message = "Ghế không hợp lệ.") @Valid Item> seats) {

    public SeatTypeUpdateRequest {
        seats = seats == null ? null : Collections.unmodifiableList(new ArrayList<>(seats));
    }

    public record Item(
            @NotNull(message = "Thiếu mã ghế.") Long id,
            @NotNull(message = "Thiếu loại ghế.") SeatType loaiGhe) {
    }
}
