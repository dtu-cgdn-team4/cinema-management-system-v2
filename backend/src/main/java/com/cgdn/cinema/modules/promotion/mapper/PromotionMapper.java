package com.cgdn.cinema.modules.promotion.mapper;

import com.cgdn.cinema.modules.promotion.dto.response.PromotionResponse;
import com.cgdn.cinema.modules.promotion.entity.Promotion;

public final class PromotionMapper {

    private PromotionMapper() {
    }

    public static PromotionResponse toResponse(Promotion p) {
        return new PromotionResponse(p.getId(), p.getTitle(), p.getContent(), p.getImageUrl(), p.getCode(),
                Boolean.TRUE.equals(p.getAutoApplied()), p.getDiscountType(), p.getDiscountValue().longValue(),
                p.getStartTime(), p.getEndTime(), p.getDaysOfWeek().stream().sorted().toList());
    }
}
