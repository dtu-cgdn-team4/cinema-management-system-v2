package com.cgdn.cinema.modules.promotion.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;
import com.cgdn.cinema.common.enums.DiscountType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Chương trình khuyến mãi (bảng khuyen_mai). Hạn dùng, thứ áp dụng, cờ tự động lọc trong PromotionRepository.
 */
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

    @Column(name = "noi_dung")
    private String content;

    @Column(name = "hinh_anh_url")
    private String imageUrl;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "loai_giam")
    private DiscountType discountType;

    /** Số tiền (SO_TIEN) hoặc số phần trăm (PHAN_TRAM). */
    @Column(name = "muc_giam")
    private BigDecimal discountValue;

    @Column(name = "bat_dau")
    private LocalDateTime startTime;

    @Column(name = "ket_thuc")
    private LocalDateTime endTime;

    @Column(name = "tu_dong_ap_dung")
    private Boolean autoApplied;

    @JdbcTypeCode(SqlTypes.TINYINT)
    @Column(name = "trang_thai")
    private Integer status;

    /** Thứ áp dụng (1–7 ISO, 1 là Thứ hai) theo ngày chiếu; rỗng nghĩa là mọi thứ. */
    @ElementCollection
    @CollectionTable(name = "khuyen_mai_thu", joinColumns = @JoinColumn(name = "khuyen_mai_id"))
    @Column(name = "thu_trong_tuan")
    @JdbcTypeCode(SqlTypes.TINYINT)
    private Set<Integer> daysOfWeek = new HashSet<>();
}
