package com.cgdn.cinema.modules.promotion.dto.response;

import java.time.LocalDateTime;
import java.util.List;
import com.cgdn.cinema.common.enums.DiscountType;

/**
 * Dữ liệu chương trình khuyến mãi / mã giảm giá dành cho Admin (Task 6.15).
 */
public record PromotionAdminResponse(
        Long id,
        String code,
        String title,
        String content,
        String imageUrl,
        DiscountType discountType,
        long discountValue,
        LocalDateTime startTime,
        LocalDateTime endTime,
        boolean autoApplied,
        int status,
        String displayStatus,
        List<Integer> daysOfWeek,
        long usageCount) {
}
