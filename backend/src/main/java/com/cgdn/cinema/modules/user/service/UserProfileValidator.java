package com.cgdn.cinema.modules.user.service;

import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import org.springframework.dao.DataIntegrityViolationException;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.time.Period;
import java.util.Locale;

/**
 * Chuẩn hóa và kiểm tra hợp lệ các trường hồ sơ nhân viên dùng chung giữa tạo mới, nâng cấp và cập nhật.
 */
public final class UserProfileValidator {

    public static final String USERNAME_REGEX = "^[A-Za-z0-9_]{3,30}$";
    public static final String EMAIL_REGEX = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$";
    public static final String VN_MOBILE_INPUT_REGEX = "^(?:0|\\+84)[35789][0-9]{8}$";
    public static final String EMPLOYEE_CITIZEN_ID_REGEX = "^[0-9]{12}$";
    public static final String PASSWORD_REGEX = "(?s)(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}";
    public static final int EMPLOYEE_MIN_AGE = 18;
    public static final int MAX_AGE = 120;

    private UserProfileValidator() {
    }

    public static String normalizeUsername(String rawUsername) {
        String username = requireTrimmed(rawUsername, "username", "Vui lòng nhập tên đăng nhập.");
        if (!username.matches(USERNAME_REGEX)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "username",
                    "Tên đăng nhập phải có 3-30 ký tự chữ, số hoặc dấu gạch dưới.");
        }
        return username;
    }

    /**
     * Kiểm tra chính sách mật khẩu và giới hạn 72 byte UTF-8 để tương thích BCrypt (không cắt ngầm mật khẩu).
     */
    public static void validatePasswordPolicy(String password, String fieldName) {
        if (password == null || password.codePointCount(0, password.length()) < 8
                || !password.matches(".*[a-z].*")
                || !password.matches(".*[A-Z].*")
                || !password.matches(".*[0-9].*")
                || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    fieldName,
                    "Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường, chữ số và tối đa 72 byte UTF-8.");
        }
    }

    public static String normalizeFullName(String rawName) {
        String fullName = requireTrimmed(rawName, "fullName", "Họ và tên không được để trống.");
        if (fullName.length() < 2 || fullName.length() > 150) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "fullName", "Họ và tên phải có 2-150 ký tự.");
        }
        return fullName;
    }

    public static String normalizeEmail(String rawEmail) {
        String email = requireTrimmed(rawEmail, "email", "Vui lòng nhập email.").toLowerCase(Locale.ROOT);
        if (email.length() > 254) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "email", "Email quá dài.");
        }
        if (!email.matches(EMAIL_REGEX)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "email", "Email không đúng định dạng.");
        }
        return email;
    }

    /**
     * Chuẩn hóa số điện thoại di động Việt Nam (nhận cả 0... và +84...) về dạng lưu trữ thống nhất 0xxxxxxxxx.
     */
    public static String normalizeVietnameseMobile(String rawPhone) {
        String trimmed = requireTrimmed(rawPhone, "phoneNumber", "Vui lòng nhập số điện thoại.");
        if (!trimmed.matches(VN_MOBILE_INPUT_REGEX)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "phoneNumber",
                    "Số điện thoại phải đúng định dạng di động Việt Nam (0xxxxxxxxx hoặc +84xxxxxxxxx).");
        }
        if (trimmed.startsWith("+84")) {
            return "0" + trimmed.substring(3);
        }
        return trimmed;
    }

    public static LocalDate validateDateOfBirth(LocalDate dateOfBirth, Clock clock) {
        if (dateOfBirth == null) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "dateOfBirth", "Vui lòng chọn ngày sinh.");
        }
        LocalDate today = LocalDate.now(clock);
        if (!dateOfBirth.isBefore(today)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR, "dateOfBirth", "Ngày sinh phải là ngày trong quá khứ.");
        }
        int age = Period.between(dateOfBirth, today).getYears();
        if (age < EMPLOYEE_MIN_AGE || age > MAX_AGE) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR, "dateOfBirth", "Nhân viên phải từ 18 đến 120 tuổi.");
        }
        return dateOfBirth;
    }

    public static String normalizeGender(String rawGender) {
        if (rawGender == null || rawGender.trim().isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "gender", "Vui lòng chọn giới tính.");
        }
        String normalized = rawGender.trim().toUpperCase(Locale.ROOT);
        return switch (normalized) {
            case "MALE", "NAM" -> "MALE";
            case "FEMALE", "NU", "NỮ" -> "FEMALE";
            case "OTHER", "KHAC", "KHÁC" -> "OTHER";
            default -> throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR, "gender", "Giới tính không hợp lệ (MALE, FEMALE hoặc OTHER).");
        };
    }

    public static String normalizeEmployeeCitizenId(String rawCitizenId) {
        String citizenId = requireTrimmed(rawCitizenId, "citizenId", "CCCD nhân viên không được để trống.");
        if (!citizenId.matches(EMPLOYEE_CITIZEN_ID_REGEX)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "citizenId",
                    "CCCD nhân viên phải gồm đúng 12 chữ số.");
        }
        return citizenId;
    }

    public static String normalizeOptionalAddress(String rawAddress) {
        if (rawAddress == null || rawAddress.trim().isEmpty()) {
            return null;
        }
        String address = rawAddress.trim();
        if (address.length() < 5) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR, "address", "Địa chỉ phải có ít nhất 5 ký tự.");
        }
        if (address.length() > 255) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR, "address", "Địa chỉ không được vượt quá 255 ký tự.");
        }
        return address;
    }

    public static String maskCitizenId(String citizenId) {
        if (citizenId == null || citizenId.isBlank()) {
            return null;
        }
        if (citizenId.length() <= 4) {
            return "*".repeat(citizenId.length());
        }
        return "*".repeat(citizenId.length() - 4) + citizenId.substring(citizenId.length() - 4);
    }

    /**
     * Ánh xạ lỗi trùng khóa duy nhất từ DB (khi nhiều request đồng thời vượt qua bước kiểm tra trước) sang lỗi nghiệp vụ theo trường.
     */
    public static BusinessException mapUniqueConstraintViolation(DataIntegrityViolationException exception) {
        String detail = exception.getMostSpecificCause().getMessage();
        if (detail == null) {
            return null;
        }
        String constraint = detail.toLowerCase(Locale.ROOT);
        if (constraint.contains("tai_khoan")) {
            return BusinessException.forField(ErrorCode.USERNAME_EXISTS, "username");
        }
        if (constraint.contains("email")) {
            return BusinessException.forField(ErrorCode.EMAIL_EXISTS, "email");
        }
        if (constraint.contains("so_dien_thoai")) {
            return BusinessException.forField(ErrorCode.PHONE_EXISTS, "phoneNumber");
        }
        if (constraint.contains("cccd")) {
            return BusinessException.forField(ErrorCode.CITIZEN_ID_EXISTS, "citizenId");
        }
        return null;
    }

    private static String requireTrimmed(String raw, String field, String emptyMessage) {
        if (raw == null || raw.trim().isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, field, emptyMessage);
        }
        return raw.trim();
    }
}
