package com.cgdn.cinema.modules.employee.service;

import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.employee.dto.request.EmployeeTab;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeListItemResponse;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeListResponse;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeTabCountsResponse;
import com.cgdn.cinema.modules.employee.mapper.EmployeeMapper;
import com.cgdn.cinema.modules.employee.repository.AdminEmployeeRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class AdminEmployeeQueryService {

    private static final int MAX_SIZE = 100;

    private final AdminEmployeeRepository repository;
    private final EmployeeMapper mapper;

    public AdminEmployeeQueryService(AdminEmployeeRepository repository, EmployeeMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    public EmployeeListResponse getEmployees(int page, int size, String keyword, EmployeeTab tab) {
        if (page < 0 || size < 1) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST);
        }
        int pageSize = Math.min(size, MAX_SIZE);
        String normalizedKeyword = StringUtils.hasText(keyword) ? keyword.strip() : null;
        PageRequest pageable = PageRequest.of(page, pageSize, Sort.by(Sort.Direction.DESC, "id"));
        Page<EmployeeListItemResponse> responsePage = repository.findPage(
                normalizedKeyword, tab, pageable).map(mapper::toListItem);
        EmployeeTabCountsResponse counts = new EmployeeTabCountsResponse(
                repository.count(normalizedKeyword, EmployeeTab.ALL),
                repository.count(normalizedKeyword, EmployeeTab.WORKING),
                repository.count(normalizedKeyword, EmployeeTab.RESIGNED),
                repository.count(normalizedKeyword, EmployeeTab.DISABLED));
        return new EmployeeListResponse(PageResponse.from(responsePage), counts);
    }

    public List<EmployeeListItemResponse> getEmployeesForExport(String keyword, EmployeeTab tab) {
        String normalizedKeyword = StringUtils.hasText(keyword) ? keyword.strip() : null;
        return repository.findForExport(normalizedKeyword, tab).stream().map(mapper::toListItem).toList();
    }
}
