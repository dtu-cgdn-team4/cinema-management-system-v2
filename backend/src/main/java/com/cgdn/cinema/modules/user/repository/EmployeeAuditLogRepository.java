package com.cgdn.cinema.modules.user.repository;

import com.cgdn.cinema.modules.user.entity.EmployeeAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/**
 * Repository lưu và truy vấn nhật ký quản trị nhân viên.
 */
public interface EmployeeAuditLogRepository extends JpaRepository<EmployeeAuditLog, Long> {

    List<EmployeeAuditLog> findByEmployeeIdOrderByOccurredAtDescIdDesc(Long employeeId);
}
