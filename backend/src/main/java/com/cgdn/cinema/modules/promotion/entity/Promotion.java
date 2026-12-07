package com.cgdn.cinema.modules.promotion.entity;

import java.math.BigDecimal;
import com.cgdn.cinema.common.enums.DiscountType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Chương trình khuyến mãi (bảng khuyen_mai). Hạn dùng, thứ áp dụng, cờ tự động lọc trong PromotionRepository.
 */
// ponytail: chỉ map cột việc tính giảm cần; màn quản lý khuyến mãi thêm các cột còn lại khi làm
@Getter
@Setter
@Entity
@Table(name = "khuyen_mai")
public class Promotion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Null khi khuyến mãi tự áp dụng, không cần nhập mã. */
    @Column(name = "ma")
    private String code;

    @Column(name = "tieu_de")
    private String title;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "loai_giam")
    private DiscountType discountType;

    /** Số tiền (SO_TIEN) hoặc số phần trăm (PHAN_TRAM). */
    @Column(name = "muc_giam")
    private BigDecimal discountValue;
}
