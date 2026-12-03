package com.cgdn.cinema.modules.employee.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.employee.dto.request.EmployeeTab;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeDetailResponse;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeDisableResponse;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeListResponse;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeTransitionResponse;
import com.cgdn.cinema.modules.employee.service.AdminEmployeeDisableService;
import com.cgdn.cinema.modules.employee.service.AdminEmployeeDetailService;
import com.cgdn.cinema.modules.employee.service.AdminEmployeeRoleService;
import com.cgdn.cinema.modules.employee.service.AdminEmployeeQueryService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/employees")
@PreAuthorize("hasRole('ADMIN')")
public class AdminEmployeeController {

    private final AdminEmployeeQueryService queryService;
    private final AdminEmployeeDetailService detailService;
    private final AdminEmployeeRoleService roleService;
    private final AdminEmployeeDisableService disableService;

    public AdminEmployeeController(
            AdminEmployeeQueryService queryService,
            AdminEmployeeDetailService detailService,
            AdminEmployeeRoleService roleService,
            AdminEmployeeDisableService disableService) {
        this.queryService = queryService;
        this.detailService = detailService;
        this.roleService = roleService;
        this.disableService = disableService;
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

    @GetMapping("/{id}")
    public ApiResponse<EmployeeDetailResponse> getEmployee(@PathVariable Long id) {
        return ApiResponse.success("Lấy thông tin nhân viên thành công", detailService.getEmployee(id));
    }

    @PostMapping("/{id}/resign")
    public ApiResponse<EmployeeTransitionResponse> resignEmployee(@PathVariable Long id) {
        return ApiResponse.success("Đã chuyển nhân viên sang trạng thái nghỉ việc", roleService.resign(id));
    }

    @PostMapping("/{id}/disable")
    public ApiResponse<EmployeeDisableResponse> disableEmployee(@PathVariable Long id) {
        return ApiResponse.success("Đã vô hiệu hóa nhân viên", disableService.disable(id));
    }

}
