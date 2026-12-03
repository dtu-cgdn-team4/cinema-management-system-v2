package com.cgdn.cinema.modules.employee.mapper;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeAccountStatusResponse;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeDetailResponse;
import com.cgdn.cinema.modules.employee.dto.response.EmployeeListItemResponse;
import com.cgdn.cinema.modules.employee.repository.AdminEmployeeRepository.EmployeeDetailRow;
import com.cgdn.cinema.modules.employee.repository.EmployeeListRow;
import org.springframework.stereotype.Component;

import java.util.Locale;

@Component
public class EmployeeMapper {

    public EmployeeListItemResponse toListItem(EmployeeListRow row) {
        return new EmployeeListItemResponse(
                row.id(), row.avatarUrl(), String.format(Locale.ROOT, "NV%06d", row.id()),
                row.fullName(), row.username(), row.email(), row.phoneNumber(),
                employmentStatus(row.role(), row.accountStatus()),
                accountStatus(row.accountStatus(), row.locked()), Role.valueOf(row.role()).getSecurityRole());
    }

    public EmployeeDetailResponse toDetail(EmployeeDetailRow row) {
        return new EmployeeDetailResponse(
                row.id(), row.avatarUrl(), String.format(Locale.ROOT, "NV%06d", row.id()),
                row.fullName(), row.username(), row.email(), row.phoneNumber(), row.dateOfBirth(),
                row.gender(), row.citizenId(), row.address(), row.cinemaId(), row.cinemaName(),
                row.loyaltyPoints(), employmentStatus(row.role(), row.accountStatus()),
                accountStatus(row.accountStatus(), row.locked()), Role.valueOf(row.role()).getSecurityRole(),
                row.createdAt(), row.updatedAt());
    }

    private String employmentStatus(String role, int accountStatus) {
        if (accountStatus == RecordStatus.DELETED.getCode()) {
            return "DISABLED";
        }
        return Role.NHAN_VIEN.name().equals(role) ? "WORKING" : "RESIGNED";
    }

    private EmployeeAccountStatusResponse accountStatus(int status, boolean locked) {
        String label = status == RecordStatus.ACTIVE.getCode() ? "Đang hoạt động" : "Vô hiệu hóa";
        return new EmployeeAccountStatusResponse(status, label, locked);
    }
}
