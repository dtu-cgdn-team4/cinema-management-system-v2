package com.cgdn.cinema.modules.booking.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import com.cgdn.cinema.common.enums.BookingChannel;
import com.cgdn.cinema.common.enums.BookingStatus;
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

/** Đơn đặt vé (bảng dat_ve), chỉ có khi đã thanh toán. Màn vé của khách và nhân viên đọc bảng này bằng SQL riêng. */
// ponytail: chỉ map cột đơn online cần; nhan_vien_id, nhan_ve_luc thêm khi bán tại quầy, soát vé cần ghi qua JPA
@Getter
@Setter
@Entity
@Table(name = "dat_ve")
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "ma_dat_ve")
    private String code;

    @Column(name = "nguoi_dung_id")
    private Long userId;

    @Column(name = "suat_chieu_id")
    private Long showtimeId;

    @Column(name = "nhan_vien_id")
    private Long staffId;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "kenh")
    private BookingChannel channel;

    @Column(name = "ten_nguoi_nhan")
    private String recipientName;

    @Column(name = "sdt_nguoi_nhan")
    private String recipientPhone;

    @Column(name = "email_nguoi_nhan")
    private String recipientEmail;

    @Column(name = "khuyen_mai_id")
    private Long promotionId;

    @Column(name = "tong_tien")
    private BigDecimal totalAmount;

    @Column(name = "tien_giam")
    private BigDecimal discountAmount;

    @Column(name = "thanh_tien")
    private BigDecimal finalAmount;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "trang_thai_dat_ve")
    private BookingStatus status;

    @Column(name = "thanh_toan_luc")
    private LocalDateTime paidAt;
}
