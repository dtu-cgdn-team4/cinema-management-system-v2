package com.cgdn.cinema.modules.user.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;

/**
 * Dữ liệu form tạo mới nhân viên bởi ADMIN (multipart/form-data, kèm part avatar).
 */
@Getter
@Setter
public class CreateEmployeeRequest {

    @NotBlank(message = "Vui lòng nhập tên đăng nhập.")
    @Pattern(regexp = "\\s*[A-Za-z0-9_]{3,30}\\s*",
            message = "Tên đăng nhập phải có 3-30 ký tự chữ, số hoặc dấu gạch dưới.")
    private String username;

    @NotBlank(message = "Vui lòng tạo mật khẩu.")
    @Pattern(regexp = "(?s)(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}",
            message = "Mật khẩu tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số.")
    private String password;

    @NotBlank(message = "Vui lòng nhập họ và tên.")
    @Size(min = 2, max = 150, message = "Họ và tên phải có 2-150 ký tự.")
    private String fullName;

    @NotBlank(message = "Vui lòng nhập email.")
    @Size(max = 254, message = "Email quá dài.")
    @Pattern(regexp = "\\s*[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\s*",
            message = "Email không đúng định dạng.")
    private String email;

    @NotBlank(message = "Vui lòng nhập số điện thoại.")
    @Pattern(regexp = "\\s*(?:0|\\+84)[35789][0-9]{8}\\s*",
            message = "Số điện thoại phải đúng định dạng di động Việt Nam (0xxxxxxxxx hoặc +84xxxxxxxxx).")
    private String phoneNumber;

    @NotNull(message = "Vui lòng chọn ngày sinh.")
    @Past(message = "Ngày sinh phải là ngày trong quá khứ.")
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate dateOfBirth;

    @NotBlank(message = "Vui lòng chọn giới tính.")
    private String gender;

    @NotBlank(message = "Vui lòng nhập số CCCD.")
    @Pattern(regexp = "\\s*[0-9]{12}\\s*", message = "CCCD nhân viên phải gồm đúng 12 chữ số.")
    private String citizenId;

    @Size(max = 255, message = "Địa chỉ không được vượt quá 255 ký tự.")
    private String address;

    @NotNull(message = "Vui lòng chọn rạp làm việc.")
    private Long cinemaId;
}
