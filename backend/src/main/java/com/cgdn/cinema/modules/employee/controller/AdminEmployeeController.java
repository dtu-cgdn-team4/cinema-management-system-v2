package com.cgdn.cinema.modules.employee.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.employee.dto.request.EmployeeTab;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeListResponse;
import com.cgdn.cinema.modules.employee.service.AdminEmployeeQueryService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/employees")
@PreAuthorize("hasRole('ADMIN')")
public class AdminEmployeeController {

    private final AdminEmployeeQueryService queryService;

    public AdminEmployeeController(AdminEmployeeQueryService queryService) {
        this.queryService = queryService;
    }

    @GetMapping
    public ApiResponse<EmployeeListResponse> getEmployees(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "ALL") EmployeeTab tab) {
        return ApiResponse.success("Lấy danh sách nhân viên thành công",
                queryService.getEmployees(page, size, keyword, tab));
    }
}
