package com.cgdn.cinema.modules.promotion.controller;

import java.util.List;
import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.promotion.dto.response.PromotionResponse;
import com.cgdn.cinema.modules.promotion.service.PromotionService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Trang Khuyến mãi của khách (SRS 6.6), xem không cần đăng nhập. */
@RestController
@RequestMapping("/api/v1/promotions")
@RequiredArgsConstructor
public class PromotionController {

    private final PromotionService promotionService;

    @GetMapping
    public ApiResponse<List<PromotionResponse>> getPromotions() {
        return ApiResponse.success(promotionService.getOngoingPromotions());
    }

    @GetMapping("/{id}")
    public ApiResponse<PromotionResponse> getPromotion(@PathVariable Long id) {
        return ApiResponse.success(promotionService.getOngoingPromotion(id));
    }
}
