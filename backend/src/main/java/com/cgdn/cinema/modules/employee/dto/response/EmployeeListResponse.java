package com.cgdn.cinema.modules.employee.dto.response;

import com.cgdn.cinema.common.response.PageResponse;

public record EmployeeListResponse(
        PageResponse<EmployeeListItemResponse> page,
        EmployeeTabCountsResponse tabCounts) {
}
