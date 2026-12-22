package com.cgdn.cinema.modules.loyalty.entity;

import com.cgdn.cinema.common.enums.PointType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Một lần cộng hoặc đổi điểm (bảng lich_su_diem), gắn với đơn. */
@Getter
@Setter
@Entity
@Table(name = "lich_su_diem")
public class PointHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "nguoi_dung_id")
    private Long userId;

    @Column(name = "dat_ve_id")
    private Long bookingId;

    /** Dương khi cộng, âm khi đổi. */
    @Column(name = "so_diem")
    private int points;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "loai")
    private PointType type;

    /** CSDL tự điền lúc thêm dòng. */
    @Column(name = "ngay_tao", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}
