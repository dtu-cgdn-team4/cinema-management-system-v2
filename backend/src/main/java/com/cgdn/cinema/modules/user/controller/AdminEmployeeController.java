package com.cgdn.cinema.modules.user.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.user.dto.request.AdminResetEmployeePasswordRequest;
import com.cgdn.cinema.modules.user.dto.request.CreateEmployeeRequest;
import com.cgdn.cinema.modules.user.dto.request.LookupCustomerRequest;
import com.cgdn.cinema.modules.user.dto.request.PromoteEmployeeRequest;
import com.cgdn.cinema.modules.user.dto.request.UpdateEmployeeRequest;
import com.cgdn.cinema.modules.user.dto.response.EmployeeDetailResponse;
import com.cgdn.cinema.modules.user.dto.response.EmployeeSummaryResponse;
import com.cgdn.cinema.modules.user.dto.response.CustomerLookupResponse;
import com.cgdn.cinema.modules.user.service.AdminEmployeeService;
import com.cgdn.cinema.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MultipartHttpServletRequest;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * API quản lý nhân viên dành riêng cho ADMIN.
 */
@Tag(name = "Admin Employee", description = "Quản lý thêm, nâng cấp và sửa nhân viên cho quản trị viên")
// Đặt tên bean riêng để không trùng với modules.employee.controller.AdminEmployeeController trên develop.
@RestController("userAdminEmployeeController")
@RequestMapping("/api/v1/admin/employees")
@PreAuthorize("hasRole('ADMIN')")
public class AdminEmployeeController {

    private static final Set<String> CREATE_ALLOWED_PARAMS = Set.of(
            "username", "password", "fullName", "email", "phoneNumber",
            "dateOfBirth", "gender", "citizenId", "address", "cinemaId", "avatar"
    );

    private static final Set<String> PROMOTE_ALLOWED_PARAMS = Set.of(
            "customerId", "cinemaId", "fullName", "email", "phoneNumber",
            "dateOfBirth", "gender", "citizenId", "address", "avatar"
    );

    private static final Set<String> UPDATE_ALLOWED_PARAMS = Set.of(
            "fullName", "email", "phoneNumber",
            "dateOfBirth", "gender", "citizenId", "address", "cinemaId", "avatar"
    );

    private final AdminEmployeeService adminEmployeeService;

    public AdminEmployeeController(AdminEmployeeService adminEmployeeService) {
        this.adminEmployeeService = adminEmployeeService;
    }

    @Operation(summary = "Lấy danh sách nhân viên (CCCD được che một phần)")
    @GetMapping
    public ApiResponse<PageResponse<EmployeeSummaryResponse>> listEmployees(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long cinemaId,
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ApiResponse.success(adminEmployeeService.listEmployees(keyword, cinemaId, pageable));
    }

    /**
     * Tạo mới tài khoản nhân viên.
     * Whitelist tham số để chặn gửi kèm trường nhạy cảm (role, status, avatarUrl);
     * part avatar để optional ở tầng binding để AvatarFileValidator trả lỗi thống nhất theo trường avatar.
     */
    @Operation(summary = "Tạo mới tài khoản nhân viên")
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<EmployeeDetailResponse>> createEmployee(
            @AuthenticationPrincipal CustomUserDetails principal,
            @Valid @ModelAttribute CreateEmployeeRequest request,
            @RequestPart(value = "avatar", required = false) MultipartFile avatar,
            HttpServletRequest servletRequest) {
        requireAdminPrincipal(principal);
        rejectUnexpectedParams(servletRequest, CREATE_ALLOWED_PARAMS);
        EmployeeDetailResponse created = adminEmployeeService.createEmployee(
                request, avatar, principal.getId(), principal.getUsername());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "Thêm nhân viên thành công", created));
    }

    @Operation(summary = "Nâng cấp tài khoản khách hàng thành nhân viên")
    @PostMapping(value = "/promotions", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<EmployeeDetailResponse> promoteCustomer(
            @AuthenticationPrincipal CustomUserDetails principal,
            @Valid @ModelAttribute PromoteEmployeeRequest request,
            @RequestPart(value = "avatar", required = false) MultipartFile avatar,
            HttpServletRequest servletRequest) {
        requireAdminPrincipal(principal);
        Set<String> presentParams = rejectUnexpectedParams(servletRequest, PROMOTE_ALLOWED_PARAMS);
        EmployeeDetailResponse promoted = adminEmployeeService.promoteCustomer(
                request, presentParams, avatar, principal.getId(), principal.getUsername());
        return ApiResponse.success("Chuyển đổi khách hàng thành nhân viên thành công", promoted);
    }

    @Operation(summary = "Tìm chính xác tài khoản theo email, số điện thoại hoặc username trước khi chuyển đổi")
    @PostMapping(value = "/customers/lookup", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ApiResponse<CustomerLookupResponse> lookupCustomer(@Valid @RequestBody LookupCustomerRequest request) {
        return ApiResponse.success(adminEmployeeService.lookupCustomer(request.identifier()));
    }

    @Operation(summary = "Xem chi tiết nhân viên để chỉnh sửa")
    @GetMapping("/{id}")
    public ApiResponse<EmployeeDetailResponse> getEmployee(@PathVariable Long id) {
        return ApiResponse.success(adminEmployeeService.getEmployee(id));
    }

    @Operation(summary = "Cập nhật thông tin nhân viên (JSON)")
    @PatchMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ApiResponse<EmployeeDetailResponse> updateEmployeeJson(
            @AuthenticationPrincipal CustomUserDetails principal,
            @PathVariable Long id,
            @RequestBody UpdateEmployeeRequest request) {
        requireAdminPrincipal(principal);
        EmployeeDetailResponse updated = adminEmployeeService.updateEmployee(
                id, request, null, principal.getId(), principal.getUsername());
        return ApiResponse.success("Cập nhật nhân viên thành công", updated);
    }

    @Operation(summary = "Cập nhật thông tin nhân viên (multipart kèm ảnh đại diện mới)")
    @PatchMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<EmployeeDetailResponse> updateEmployeeMultipart(
            @AuthenticationPrincipal CustomUserDetails principal,
            @PathVariable Long id,
            @RequestPart(value = "avatar", required = false) MultipartFile avatar,
            HttpServletRequest servletRequest) {
        requireAdminPrincipal(principal);
        Set<String> presentParams = rejectUnexpectedParams(servletRequest, UPDATE_ALLOWED_PARAMS);
        UpdateEmployeeRequest request = buildUpdateRequestFromMultipart(servletRequest, presentParams);
        EmployeeDetailResponse updated = adminEmployeeService.updateEmployee(
                id, request, avatar, principal.getId(), principal.getUsername());
        return ApiResponse.success("Cập nhật nhân viên thành công", updated);
    }

    /**
     * Đặt lại mật khẩu cho nhân viên đang hoạt động (không yêu cầu mật khẩu hiện tại).
     * Dùng endpoint riêng thay vì PATCH /{id} để tách biệt kiểm tra chính sách mật khẩu và không cho sửa mật khẩu qua form hồ sơ.
     */
    @Operation(summary = "Đặt lại mật khẩu nhân viên")
    @PatchMapping(value = "/{id}/password", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ApiResponse<Void> resetEmployeePassword(
            @AuthenticationPrincipal CustomUserDetails principal,
            @PathVariable Long id,
            @RequestBody AdminResetEmployeePasswordRequest request) {
        requireAdminPrincipal(principal);
        adminEmployeeService.resetEmployeePassword(id, request, principal.getId(), principal.getUsername());
        return ApiResponse.success("Đặt lại mật khẩu nhân viên thành công", null);
    }

    private void requireAdminPrincipal(CustomUserDetails principal) {
        if (principal == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
    }

    private Set<String> rejectUnexpectedParams(HttpServletRequest servletRequest, Set<String> allowedParams) {
        Set<String> presentParams = new LinkedHashSet<>(servletRequest.getParameterMap().keySet());
        for (String param : presentParams) {
            if (!allowedParams.contains(param)) {
                throw new BusinessException(
                        ErrorCode.INVALID_REQUEST,
                        param,
                        "Trường '" + param + "' không được phép gửi trong yêu cầu này.");
            }
        }
        if (servletRequest instanceof MultipartHttpServletRequest multipartRequest) {
            for (String fileKey : multipartRequest.getFileMap().keySet()) {
                if (!allowedParams.contains(fileKey)) {
                    throw new BusinessException(
                            ErrorCode.INVALID_REQUEST,
                            fileKey,
                            "Tệp '" + fileKey + "' không được phép gửi trong yêu cầu này.");
                }
            }
        }
        return presentParams;
    }

    private UpdateEmployeeRequest buildUpdateRequestFromMultipart(
            HttpServletRequest servletRequest,
            Set<String> presentParams) {
        UpdateEmployeeRequest request = new UpdateEmployeeRequest();
        if (presentParams.contains("fullName")) {
            request.setFullName(servletRequest.getParameter("fullName"));
        }
        if (presentParams.contains("email")) {
            request.setEmail(servletRequest.getParameter("email"));
        }
        if (presentParams.contains("phoneNumber")) {
            request.setPhoneNumber(servletRequest.getParameter("phoneNumber"));
        }
        if (presentParams.contains("dateOfBirth")) {
            String rawDob = servletRequest.getParameter("dateOfBirth");
            if (rawDob == null || rawDob.trim().isEmpty()) {
                request.setDateOfBirth(null);
            } else {
                try {
                    request.setDateOfBirth(LocalDate.parse(rawDob.trim()));
                } catch (DateTimeParseException ex) {
                    throw new BusinessException(
                            ErrorCode.VALIDATION_ERROR,
                            "dateOfBirth",
                            "Ngày sinh không đúng định dạng yyyy-MM-dd.");
                }
            }
        }
        if (presentParams.contains("gender")) {
            request.setGender(servletRequest.getParameter("gender"));
        }
        if (presentParams.contains("citizenId")) {
            request.setCitizenId(servletRequest.getParameter("citizenId"));
        }
        if (presentParams.contains("address")) {
            request.setAddress(servletRequest.getParameter("address"));
        }
        if (presentParams.contains("cinemaId")) {
            String rawCinemaId = servletRequest.getParameter("cinemaId");
            if (rawCinemaId == null || rawCinemaId.trim().isEmpty()) {
                request.setCinemaId(null);
            } else {
                try {
                    request.setCinemaId(Long.valueOf(rawCinemaId.trim()));
                } catch (NumberFormatException ex) {
                    throw new BusinessException(
                            ErrorCode.VALIDATION_ERROR,
                            "cinemaId",
                            "Mã rạp không hợp lệ.");
                }
            }
        }
        return request;
    }
}
