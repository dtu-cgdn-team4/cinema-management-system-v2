package com.cgdn.cinema.modules.promotion.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

class PromotionServiceTest {

    private final JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
    private final PromotionService service = new PromotionService(jdbcTemplate);

    @Test
    void calculatesPercentageDiscount() throws Exception {
        stubPromotion("PHAN_TRAM", BigDecimal.valueOf(10));

        PromotionService.Discount discount = service.calculate("SAVE10", LocalDateTime.now(), 2, 500_000);

        assertThat(discount.amount()).isEqualTo(50_000);
        assertThat(discount.promotionId()).isEqualTo(7L);
    }

    @Test
    void capsDiscountAtTicketTotal() throws Exception {
        stubPromotion("PHAN_TRAM", BigDecimal.valueOf(150));

        PromotionService.Discount discount = service.calculate("SAVE150", LocalDateTime.now(), 2, 100_000);

        assertThat(discount.amount()).isEqualTo(100_000);
    }

    @Test
    void rejectsUnavailablePromotionCode() throws Exception {
        when(jdbcTemplate.query(anyString(), any(RowMapper.class), any(Object[].class))).thenReturn(List.of());

        assertThatThrownBy(() -> service.calculate("EXPIRED", LocalDateTime.now(), 2, 100_000))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.PROMOTION_NOT_AVAILABLE);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private void stubPromotion(String type, BigDecimal amount) throws Exception {
        when(jdbcTemplate.query(anyString(), any(RowMapper.class), any(Object[].class))).thenAnswer(invocation -> {
            RowMapper mapper = invocation.getArgument(1);
            java.sql.ResultSet resultSet = mock(java.sql.ResultSet.class);
            when(resultSet.getLong("id")).thenReturn(7L);
            when(resultSet.getString("loai_giam")).thenReturn(type);
            when(resultSet.getBigDecimal("muc_giam")).thenReturn(amount);
            return List.of(mapper.mapRow(resultSet, 0));
        });
    }
}
