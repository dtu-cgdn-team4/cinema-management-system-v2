package com.cgdn.cinema.modules.promotion.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class PromotionService {

    private static final String PROMOTION_QUERY = """
            select km.id, km.loai_giam, km.muc_giam
            from khuyen_mai km
            where km.trang_thai = 1
              and km.bat_dau <= ? and km.ket_thuc >= ?
              and (not exists (select 1 from khuyen_mai_thu kmt where kmt.khuyen_mai_id = km.id)
                   or exists (select 1 from khuyen_mai_thu kmt
                              where kmt.khuyen_mai_id = km.id and kmt.thu_trong_tuan = ?))
            """;

    private final JdbcTemplate jdbcTemplate;

    public Discount calculate(String code, LocalDateTime now, int isoDayOfWeek, long totalAmount) {
        String sql = code == null || code.isBlank()
                ? PROMOTION_QUERY + " and km.tu_dong_ap_dung = true"
                : PROMOTION_QUERY + " and km.ma = ?";
        Object[] parameters = code == null || code.isBlank()
                ? new Object[]{now, now, isoDayOfWeek}
                : new Object[]{now, now, isoDayOfWeek, code.trim()};
        List<Promotion> promotions = jdbcTemplate.query(sql, (rs, rowNum) -> new Promotion(
                rs.getLong("id"), rs.getString("loai_giam"), rs.getBigDecimal("muc_giam")), parameters);
        Optional<Promotion> chosen = promotions.stream()
                .max((first, second) -> Long.compare(discountFor(first, totalAmount),
                        discountFor(second, totalAmount)));
        if (code != null && !code.isBlank() && chosen.isEmpty()) {
            throw new BusinessException(ErrorCode.PROMOTION_NOT_AVAILABLE);
        }
        if (chosen.isEmpty()) {
            return new Discount(null, 0L);
        }
        Promotion promotion = chosen.get();
        return new Discount(promotion.id(), discountFor(promotion, totalAmount));
    }

    private static long discountFor(Promotion promotion, long totalAmount) {
        BigDecimal discount = switch (promotion.type()) {
            case "SO_TIEN" -> promotion.amount();
            case "PHAN_TRAM" -> BigDecimal.valueOf(totalAmount)
                    .multiply(promotion.amount()).divide(BigDecimal.valueOf(100), 0, RoundingMode.DOWN);
            default -> BigDecimal.ZERO;
        };
        return discount.min(BigDecimal.valueOf(totalAmount)).max(BigDecimal.ZERO).longValue();
    }

    public record Discount(Long promotionId, long amount) {
    }

    private record Promotion(Long id, String type, BigDecimal amount) {
    }
}
