package com.cgdn.cinema.modules.pricing.entity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.LocalDateTime;
import com.cgdn.cinema.common.enums.TicketPriceStatus;
import com.cgdn.cinema.common.enums.SeatType;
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

@Getter
@Setter
@Entity
@Table(name = "bang_gia")
public class TicketPrice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "ten_cau_hinh", nullable = false, length = 120)
    private String name;

    /** ISO: 1 = Thứ hai ... 7 = Chủ nhật. */
    @JdbcTypeCode(SqlTypes.TINYINT)
    @Column(name = "thu_trong_tuan")
    private Integer dayOfWeek;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "loai_ghe")
    private SeatType seatType;

    @Column(name = "gia")
    private BigDecimal price;

    @Column(name = "dinh_dang", nullable = false, length = 2)
    private String format;

    @Column(name = "ngay_ap_dung", nullable = false, length = 20)
    private String applicableDays;

    @Column(name = "gio_bat_dau", nullable = false)
    private LocalTime startTime;

    @Column(name = "gio_ket_thuc", nullable = false)
    private LocalTime endTime;

    @Column(name = "ngay_bat_dau")
    private LocalDate effectiveStartDate;

    @Column(name = "ngay_ket_thuc")
    private LocalDate effectiveEndDate;

    @Column(name = "dieu_kien", length = 1000)
    private String condition;

    @Enumerated(EnumType.STRING)
    @Column(name = "trang_thai_cau_hinh", nullable = false, length = 12)
    private TicketPriceStatus status;

    @Column(name = "ngay_cap_nhat", insertable = false, updatable = false)
    private LocalDateTime updatedAt;
}
