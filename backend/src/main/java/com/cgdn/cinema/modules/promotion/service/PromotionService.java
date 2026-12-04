package com.cgdn.cinema.modules.promotion.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.util.Comparator;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.promotion.entity.Promotion;
import com.cgdn.cinema.modules.promotion.repository.PromotionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PromotionService {

    private final PromotionRepository promotionRepository;

    /**
     * Khuyến mãi cho một đơn có tổng tiền vé {@code totalAmount}, xét lúc {@code now} và thứ của ngày chiếu.
     * Có mã thì chỉ xét mã đó, mã không dùng được thì báo lỗi; không có mã thì lấy khuyến mãi tự động giảm
     * nhiều nhất. Không cộng dồn nhiều khuyến mãi.
     */
    public Discount calculate(String code, LocalDateTime now, DayOfWeek showDay, long totalAmount) {
        int day = showDay.getValue();
        if (code != null && !code.isBlank()) {
            return promotionRepository.findAvailableByCode(code.trim(), now, day)
                    .map(promotion -> discount(promotion, totalAmount))
                    .orElseThrow(() -> new BusinessException(ErrorCode.PROMOTION_NOT_AVAILABLE));
        }
        return promotionRepository.findAvailableAuto(now, day).stream()
                .map(promotion -> discount(promotion, totalAmount))
                .max(Comparator.comparingLong(Discount::amount))
                .orElse(Discount.NONE);
    }

    /** SO_TIEN trừ một lần cho cả đơn (chốt 04/12/2026); khoản giảm không vượt tổng tiền. */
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
