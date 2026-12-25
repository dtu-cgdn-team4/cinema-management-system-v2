package com.cgdn.cinema.modules.employee.service;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeAccountStatusResponse;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeDisableResponse;
import com.cgdn.cinema.modules.employee.exception.EmployeeConflictException;
import com.cgdn.cinema.modules.employee.repository.AdminEmployeeRepository;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

@Service
public class AdminEmployeeDisableService {

    private static final String DISABLED_LABEL = "Vô hiệu hóa";

    private final AdminEmployeeRepository employeeRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public AdminEmployeeDisableService(
            AdminEmployeeRepository employeeRepository, UserRepository userRepository, Clock clock) {
        this.employeeRepository = employeeRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional
    public EmployeeDisableResponse disable(Long id) {
        if (!employeeRepository.lockUser(id)) {
            throw new BusinessException(ErrorCode.EMPLOYEE_NOT_FOUND);
        }
        if (employeeRepository.findEmployeeDetail(id).isEmpty()) {
            throw new BusinessException(ErrorCode.EMPLOYEE_NOT_FOUND);
        }

        User user = userRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.EMPLOYEE_NOT_FOUND));
        if (user.getRole() != Role.NHAN_VIEN
                || !Integer.valueOf(RecordStatus.ACTIVE.getCode()).equals(user.getStatus())) {
            throw new EmployeeConflictException(
                    "Chỉ nhân viên đang làm việc và đang hoạt động mới có thể bị vô hiệu hóa.");
        }

        user.setStatus(RecordStatus.DELETED.getCode());
        userRepository.saveAndFlush(user);
        employeeRepository.revokeRefreshTokens(id, LocalDateTime.now(clock));

        EmployeeAccountStatusResponse accountStatus = new EmployeeAccountStatusResponse(
                RecordStatus.DELETED.getCode(), DISABLED_LABEL, Boolean.TRUE.equals(user.getLocked()));
        return new EmployeeDisableResponse(id, accountStatus, true);
    }
}
