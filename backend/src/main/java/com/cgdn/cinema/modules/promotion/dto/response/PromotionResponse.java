package com.cgdn.cinema.modules.promotion.dto.response;

import java.time.LocalDateTime;
import java.util.List;
import com.cgdn.cinema.common.enums.DiscountType;

/**
 * Khuyến mãi trên trang Khuyến mãi của khách (SRS 6.6). {@code code} null khi khuyến mãi tự áp dụng;
 * {@code discountValue} là số tiền (SO_TIEN) hoặc số phần trăm (PHAN_TRAM); {@code daysOfWeek} rỗng là mọi thứ.
 */
public record PromotionResponse(
        Long id,
        String title,
        String content,
        String imageUrl,
        String code,
        boolean autoApplied,
        DiscountType discountType,
        long discountValue,
        LocalDateTime startTime,
        LocalDateTime endTime,
        List<Integer> daysOfWeek) {
}
