package com.cgdn.cinema.modules.employee.service;

import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeDetailResponse;
import com.cgdn.cinema.modules.employee.mapper.EmployeeMapper;
import com.cgdn.cinema.modules.employee.repository.AdminEmployeeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AdminEmployeeDetailService {

    private final AdminEmployeeRepository repository;
    private final EmployeeMapper mapper;

    public AdminEmployeeDetailService(AdminEmployeeRepository repository, EmployeeMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    public EmployeeDetailResponse getEmployee(Long id) {
        return repository.findEmployeeDetail(id)
                .map(mapper::toDetail)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
    }
}
