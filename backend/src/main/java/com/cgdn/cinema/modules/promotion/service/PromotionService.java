package com.cgdn.cinema.modules.promotion.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.promotion.dto.response.PromotionResponse;
import com.cgdn.cinema.modules.promotion.entity.Promotion;
import com.cgdn.cinema.modules.promotion.mapper.PromotionMapper;
import com.cgdn.cinema.modules.promotion.repository.PromotionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PromotionService {

    private final PromotionRepository promotionRepository;
    private final Clock clock;

    /** Khuyến mãi đang diễn ra cho trang Khuyến mãi (SRS 6.6.1), mới bắt đầu xếp trước. */
    public List<PromotionResponse> getOngoingPromotions() {
        return promotionRepository.findOngoing(LocalDateTime.now(clock)).stream()
                .map(PromotionMapper::toResponse)
                .toList();
    }

    /** Chi tiết khuyến mãi (SRS 6.6.2); đã xóa, chưa bắt đầu hoặc đã kết thúc thì coi như không có. */
    public PromotionResponse getOngoingPromotion(Long id) {
        return promotionRepository.findOngoingById(id, LocalDateTime.now(clock))
                .map(PromotionMapper::toResponse)
                .orElseThrow(() -> new BusinessException(ErrorCode.PROMOTION_NOT_FOUND));
    }

    /**
     * Khuyến mãi cho một đơn có tổng tiền vé {@code totalAmount}, xét lúc {@code now} và thứ của ngày chiếu.
     * Mỗi đơn một khuyến mãi: lấy cái giảm nhiều nhất trong các khuyến mãi tự động và mã khách nhập (Q&A #57).
     * Mã nhập không dùng được thì báo lỗi.
     */
    public Discount calculate(String code, LocalDateTime now, DayOfWeek showDay, long totalAmount) {
        int day = showDay.getValue();
        List<Promotion> candidates = new ArrayList<>();
        if (code != null && !code.isBlank()) {
            // Đứng đầu danh sách để mã khách nhập thắng khi giảm bằng nhau
            candidates.add(promotionRepository.findAvailableByCode(code.trim(), now, day)
                    .orElseThrow(() -> new BusinessException(ErrorCode.PROMOTION_NOT_AVAILABLE)));
        }
        candidates.addAll(promotionRepository.findAvailableAuto(now, day));
        return candidates.stream()
                .map(promotion -> discount(promotion, totalAmount))
                .max(Comparator.comparingLong(Discount::amount))
                .orElse(Discount.NONE);
    }

    /** SO_TIEN trừ một lần cho cả đơn; khoản giảm tối đa bằng tổng tiền vé (Q&A #57). */
    private static Discount discount(Promotion promotion, long totalAmount) {
        BigDecimal amount = switch (promotion.getDiscountType()) {
            case SO_TIEN -> promotion.getDiscountValue();
            case PHAN_TRAM -> BigDecimal.valueOf(totalAmount).multiply(promotion.getDiscountValue())
                    .divide(BigDecimal.valueOf(100), 0, RoundingMode.DOWN);
        };
        long capped = Math.max(0, Math.min(amount.longValue(), totalAmount));
        return new Discount(promotion.getId(), promotion.getCode(), promotion.getTitle(), capped);
    }

    /** Khuyến mãi được áp; {@link #NONE} khi không có. */
    public record Discount(Long promotionId, String code, String title, long amount) {
        public static final Discount NONE = new Discount(null, null, null, 0);
    }
}
