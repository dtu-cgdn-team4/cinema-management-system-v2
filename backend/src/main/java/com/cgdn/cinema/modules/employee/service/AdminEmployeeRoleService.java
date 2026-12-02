package com.cgdn.cinema.modules.employee.service;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeTransitionResponse;
import com.cgdn.cinema.modules.employee.exception.EmployeeConflictException;
import com.cgdn.cinema.modules.employee.repository.AdminEmployeeRepository;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

@Service
public class AdminEmployeeRoleService {

    private final AdminEmployeeRepository employeeRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public AdminEmployeeRoleService(
            AdminEmployeeRepository employeeRepository, UserRepository userRepository, Clock clock) {
        this.employeeRepository = employeeRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional
    public EmployeeTransitionResponse resign(Long id) {
        if (!employeeRepository.lockUser(id)) {
            throw new BusinessException(ErrorCode.USER_NOT_FOUND);
        }
        User user = userRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        if (user.getRole() != Role.NHAN_VIEN
                || !Integer.valueOf(RecordStatus.ACTIVE.getCode()).equals(user.getStatus())) {
            throw new EmployeeConflictException(
                    "Chỉ nhân viên đang làm việc và có tài khoản hoạt động mới có thể chuyển trạng thái.");
        }

        user.setRole(Role.KHACH_HANG);
        user.setCinemaId(null);
        user.setTokenVersion((user.getTokenVersion() == null ? 0 : user.getTokenVersion()) + 1);
        userRepository.saveAndFlush(user);
        employeeRepository.revokeRefreshTokens(id, LocalDateTime.now(clock));
        return new EmployeeTransitionResponse(id, "RESIGNED", Role.KHACH_HANG.getSecurityRole(), true);
    }
}
