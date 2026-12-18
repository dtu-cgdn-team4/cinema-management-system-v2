package com.cgdn.cinema.modules.promotion.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import com.cgdn.cinema.common.enums.DiscountType;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.promotion.entity.Promotion;
import com.cgdn.cinema.modules.promotion.repository.PromotionRepository;
import org.junit.jupiter.api.Test;

/** Cách tính khuyến mãi; lọc theo hạn dùng và thứ trong tuần kiểm tra ở SeatSelectionApiTest trên H2. */
class PromotionServiceTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 4, 10, 0);

    private final PromotionRepository repository = mock(PromotionRepository.class);
    private final PromotionService service = new PromotionService(repository, Clock.systemUTC());

    @Test
    void percentageIsTakenFromTheOrderTotal() {
        withCode(promotion(7L, "SAVE10", DiscountType.PHAN_TRAM, 10));

        PromotionService.Discount discount = service.calculate("SAVE10", NOW, DayOfWeek.MONDAY, 500_000);

        assertThat(discount.amount()).isEqualTo(50_000);
        assertThat(discount.promotionId()).isEqualTo(7L);
        assertThat(discount.code()).isEqualTo("SAVE10");
    }

    @Test
    void fixedAmountIsTakenOncePerOrderNotPerTicket() {
        withCode(promotion(1L, "MINUS10K", DiscountType.SO_TIEN, 10_000));

        // 3 vé × 50.000đ
        assertThat(service.calculate("MINUS10K", NOW, DayOfWeek.MONDAY, 150_000).amount()).isEqualTo(10_000);
    }

    @Test
    void discountNeverExceedsTheTotal() {
        withCode(promotion(1L, "BIG", DiscountType.SO_TIEN, 200_000));

        assertThat(service.calculate("BIG", NOW, DayOfWeek.MONDAY, 100_000).amount()).isEqualTo(100_000);
    }

    @Test
    void withoutCodeTheBiggestAutomaticPromotionWins() {
        when(repository.findAvailableAuto(NOW, DayOfWeek.TUESDAY.getValue())).thenReturn(List.of(
                promotion(1L, null, DiscountType.SO_TIEN, 10_000),
                promotion(2L, null, DiscountType.PHAN_TRAM, 20)));

        PromotionService.Discount discount = service.calculate(" ", NOW, DayOfWeek.TUESDAY, 100_000);

        assertThat(discount.promotionId()).isEqualTo(2L);
        assertThat(discount.amount()).isEqualTo(20_000);
    }

    @Test
    void enteredCodeCompetesWithAutomaticPromotions() {
        when(repository.findAvailableAuto(NOW, DayOfWeek.TUESDAY.getValue())).thenReturn(List.of(
                promotion(1L, null, DiscountType.SO_TIEN, 10_000)));
        when(repository.findAvailableByCode("HSSV20", NOW, DayOfWeek.TUESDAY.getValue()))
                .thenReturn(Optional.of(promotion(3L, "HSSV20", DiscountType.PHAN_TRAM, 20)));

        // 20% của 90.000 = 18.000 > 10.000: mã thắng
        assertThat(service.calculate("HSSV20", NOW, DayOfWeek.TUESDAY, 90_000).code()).isEqualTo("HSSV20");
        // 20% của 45.000 = 9.000 < 10.000: khuyến mãi tự động thắng (Q&A #57)
        PromotionService.Discount oneTicket = service.calculate("HSSV20", NOW, DayOfWeek.TUESDAY, 45_000);
        assertThat(oneTicket.promotionId()).isEqualTo(1L);
        assertThat(oneTicket.amount()).isEqualTo(10_000);
    }

    @Test
    void noAutomaticPromotionMeansNoDiscount() {
        when(repository.findAvailableAuto(any(), anyInt())).thenReturn(List.of());

        assertThat(service.calculate(null, NOW, DayOfWeek.MONDAY, 100_000)).isEqualTo(PromotionService.Discount.NONE);
    }

    @Test
    void unavailableCodeIsRejected() {
        when(repository.findAvailableByCode(anyString(), any(), anyInt())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.calculate("EXPIRED", NOW, DayOfWeek.MONDAY, 100_000))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.PROMOTION_NOT_AVAILABLE);
    }

    private void withCode(Promotion promotion) {
        when(repository.findAvailableByCode(promotion.getCode(), NOW, DayOfWeek.MONDAY.getValue()))
                .thenReturn(Optional.of(promotion));
    }

    private static Promotion promotion(Long id, String code, DiscountType type, long value) {
        Promotion promotion = new Promotion();
        promotion.setId(id);
        promotion.setCode(code);
        promotion.setTitle("KM " + id);
        promotion.setDiscountType(type);
        promotion.setDiscountValue(BigDecimal.valueOf(value));
        return promotion;
    }
}
