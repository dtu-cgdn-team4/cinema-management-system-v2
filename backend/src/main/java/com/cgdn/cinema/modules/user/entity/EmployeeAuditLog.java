package com.cgdn.cinema.modules.user.entity;

import com.cgdn.cinema.common.constants.AppConstants;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Nhật ký tối thiểu cho các thao tác quản trị nhân viên: tạo mới, nâng cấp từ khách hàng, cập nhật và chuyển rạp.
 */
@Getter
@Setter
@Entity
@Table(name = "lich_su_nhan_vien")
public class EmployeeAuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "hanh_dong", nullable = false, length = 30)
    private String action;

    @Column(name = "nhan_vien_id", nullable = false)
    private Long employeeId;

    @Column(name = "nguoi_thuc_hien_id")
    private Long actorId;

    @Column(name = "nguoi_thuc_hien_tai_khoan", length = 100)
    private String actorUsername;

    @Column(name = "rap_cu_id")
    private Long oldCinemaId;

    @Column(name = "rap_moi_id")
    private Long newCinemaId;

    @Column(name = "chi_tiet", length = 500)
    private String details;

    @Column(name = "thoi_diem", nullable = false, updatable = false)
    private LocalDateTime occurredAt;

    @PrePersist
    protected void onCreate() {
        if (occurredAt == null) {
            occurredAt = LocalDateTime.now(AppConstants.ZONE);
        }
    }
}
