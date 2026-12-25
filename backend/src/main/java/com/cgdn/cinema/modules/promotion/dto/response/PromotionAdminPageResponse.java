package com.cgdn.cinema.modules.promotion.dto.response;

import java.util.List;
import java.util.Map;

/**
 * Kết quả phân trang danh sách khuyến mãi cho Admin kèm số lượng thống kê theo từng tab trạng thái.
 */
public record PromotionAdminPageResponse(
        List<PromotionAdminResponse> content,
        int page,
        int size,
        long totalElements,
        int totalPages,
        Map<String, Long> summaryCounts) {
}
