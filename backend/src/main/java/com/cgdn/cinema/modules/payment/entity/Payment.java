package com.cgdn.cinema.modules.payment.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import com.cgdn.cinema.common.enums.PaymentMethod;
import com.cgdn.cinema.common.enums.PaymentStatus;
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

/** Giao dịch thanh toán (bảng thanh_toan), có từ lúc khách bấm thanh toán, gắn đơn khi thành công. */
@Getter
@Setter
@Entity
@Table(name = "thanh_toan")
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Null tới khi tạo được đơn. */
    @Column(name = "dat_ve_id")
    private Long bookingId;

    @Column(name = "nguoi_dung_id")
    private Long userId;

    @Column(name = "suat_chieu_id")
    private Long showtimeId;

    @Column(name = "khuyen_mai_id")
    private Long promotionId;

    /** Tổng tiền vé trước giảm, đã chốt lúc bấm thanh toán. */
    @Column(name = "tong_tien")
    private BigDecimal totalAmount;

    /** Số tiền VND khách trả (đơn PayPal gửi sang PayPal bằng USD quy đổi). */
    @Column(name = "so_tien")
    private BigDecimal amount;

    @Column(name = "tien_khach_dua")
    private BigDecimal amountReceived;

    @Column(name = "tien_thoi")
    private BigDecimal changeAmount;

    @Column(name = "khoa_lap_lai")
    private String idempotencyKey;

    @Column(name = "nhan_vien_id")
    private Long staffId;

    @Column(name = "rap_id")
    private Long cinemaId;

    @Column(name = "request_hash")
    private String requestHash;

    @Column(name = "transfer_bank")
    private String transferBank;

    @Column(name = "transfer_account")
    private String transferAccount;

    @Column(name = "hold_prices", length = 2000)
    private String holdPrices;

    @Column(name = "het_han")
    private LocalDateTime expiresAt;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "phuong_thuc")
    private PaymentMethod method;

    /** Mã đơn PayPal, mã giao dịch VNPAY hoặc mã thanh toán tại quầy. */
    @Column(name = "ma_giao_dich")
    private String transactionCode;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "trang_thai_thanh_toan")
    private PaymentStatus status;

    /** Lúc tạo giao dịch, đổi thành lúc có kết quả. */
    @Column(name = "thoi_diem")
    private LocalDateTime time;
}
