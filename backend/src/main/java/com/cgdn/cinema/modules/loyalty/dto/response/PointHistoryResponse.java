package com.cgdn.cinema.modules.loyalty.dto.response;

import java.time.LocalDateTime;

/** Một dòng lịch sử điểm; points dương khi cộng, âm khi đổi. */
public record PointHistoryResponse(Long id, LocalDateTime createdAt, String movieTitle, int points) {
}
