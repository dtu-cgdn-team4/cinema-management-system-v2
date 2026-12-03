package com.cgdn.cinema.modules.user.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;

/**
 * Dữ liệu nâng cấp tài khoản KHACH_HANG hiện có thành NHAN_VIEN.
 * Các trường hồ sơ chỉ ghi đè khi được gửi trong request; service gộp với dữ liệu khách hàng hiện có
 * rồi mới kiểm tra hợp lệ toàn bộ trước khi đổi vai trò.
 */
@Getter
@Setter
public class PromoteEmployeeRequest {

    @NotNull(message = "Vui lòng chọn tài khoản khách hàng cần nâng cấp.")
    private Long customerId;

    @NotNull(message = "Vui lòng chọn rạp làm việc.")
    private Long cinemaId;

    private String fullName;
    private String email;
    private String phoneNumber;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate dateOfBirth;

    private String gender;
    private String citizenId;

    @Size(max = 255, message = "Địa chỉ không được vượt quá 255 ký tự.")
    private String address;
}
