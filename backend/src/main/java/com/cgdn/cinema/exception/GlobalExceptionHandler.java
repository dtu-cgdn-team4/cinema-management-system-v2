package com.cgdn.cinema.exception;

import com.cgdn.cinema.common.response.ApiResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

/** Chuyển lỗi thành ApiResponse: code là HTTP status, message hiển thị được cho người dùng. */
@Slf4j
@RestControllerAdvice
@RequiredArgsConstructor
public class GlobalExceptionHandler implements AuthenticationEntryPoint, AccessDeniedHandler {

    private static final String REGISTRATION_PATH = "/api/v1/auth/register";
    private static final String COMPLETE_PROFILE_PATH = "/api/v1/auth/complete-profile";
    private static final String ADMIN_EMPLOYEES_PREFIX = "/api/v1/admin/employees";
    private static final String ADMIN_ROOMS_PATH = "/api/v1/admin/rooms";
    private static final String REGISTRATION_VALIDATION_MESSAGE = "Dữ liệu đăng ký không hợp lệ.";
    private final ObjectMapper objectMapper;

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiResponse<Void>> handleBusiness(BusinessException ex, HttpServletRequest request) {
        ErrorCode code = ex.getErrorCode();
        // Lỗi đăng ký vẫn trả errors theo tên trường; các API đăng nhập giữ errorCode như trên develop.
        if (ex.field() != null) {
            if (usesFieldErrors(request)) {
                return ResponseEntity.status(code.getStatus())
                        .body(ApiResponse.errorWithErrors(code.getStatus().value(), code.getCode(),
                                ex.getMessage(), Map.of(ex.field(), ex.getMessage())));
            }
            return ResponseEntity.status(code.getStatus())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(ApiResponse.error(code.getStatus().value(), ex.getMessage(),
                            Map.of(ex.field(), ex.getMessage())));
        }
        return ResponseEntity.status(code.getStatus())
                .contentType(MediaType.APPLICATION_JSON)
                .body(ApiResponse.error(code.getStatus().value(), code.getCode(), ex.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<?> handleValidation(MethodArgumentNotValidException ex, HttpServletRequest request) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            String message = error.isBindingFailure()
                    ? "Giá trị không đúng định dạng."
                    : error.getDefaultMessage();
            fieldErrors.putIfAbsent(error.getField(), message);
        }
        if (isRegistration(request)) {
            return ResponseEntity.badRequest()
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(ApiResponse.error(400, REGISTRATION_VALIDATION_MESSAGE, fieldErrors));
        }
        ErrorCode code = ErrorCode.VALIDATION_ERROR;
        if (COMPLETE_PROFILE_PATH.equals(request.getRequestURI()) || usesFieldErrors(request)) {
            return ResponseEntity.status(code.getStatus())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(ApiResponse.errorWithErrors(
                            code.getStatus().value(), code.getCode(), code.getMessage(), fieldErrors));
        }
        return ResponseEntity.status(code.getStatus())
                .contentType(MediaType.APPLICATION_JSON)
                .body(ApiResponse.error(code.getStatus().value(), code.getCode(), code.getMessage(), fieldErrors));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ApiResponse<Void>> handleMaxUploadSize(MaxUploadSizeExceededException ex) {
        ErrorCode code = ErrorCode.VALIDATION_ERROR;
        String message = "Ảnh đại diện không được vượt quá 5 MB.";
        return ResponseEntity.status(code.getStatus())
                .body(ApiResponse.errorWithErrors(
                        code.getStatus().value(), code.getCode(), message, Map.of("avatar", message)));
    }

    @ExceptionHandler(MissingServletRequestPartException.class)
    public ResponseEntity<ApiResponse<Void>> handleMissingPart(MissingServletRequestPartException ex) {
        ErrorCode code = ErrorCode.VALIDATION_ERROR;
        String partName = ex.getRequestPartName();
        String message = "Thiếu tệp tải lên bắt buộc: " + partName;
        return ResponseEntity.status(code.getStatus())
                .body(ApiResponse.errorWithErrors(
                        code.getStatus().value(), code.getCode(), message, Map.of(partName, message)));
    }

    @ExceptionHandler(MultipartException.class)
    public ResponseEntity<ApiResponse<Void>> handleMultipartError(MultipartException ex) {
        return toResponse(ErrorCode.INVALID_REQUEST);
    }

    @ExceptionHandler({MethodArgumentTypeMismatchException.class, HttpMessageNotReadableException.class})
    public ResponseEntity<ApiResponse<Void>> handleBadRequest(Exception ex, HttpServletRequest request) {
        if (ex instanceof HttpMessageNotReadableException && isRegistration(request)) {
            return ResponseEntity.badRequest()
                    .body(ApiResponse.error(400, REGISTRATION_VALIDATION_MESSAGE));
        }
        return toResponse(ErrorCode.INVALID_REQUEST);
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ApiResponse<Void>> handleMissingParam(MissingServletRequestParameterException ex) {
        ErrorCode code = ErrorCode.INVALID_REQUEST;
        return ResponseEntity.status(code.getStatus())
                .contentType(MediaType.APPLICATION_JSON)
                .body(ApiResponse.error(code.getStatus().value(), code.getCode(),
                        "Thiếu tham số bắt buộc: " + ex.getParameterName()));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiResponse<Void>> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
        return ResponseEntity.status(405)
                .contentType(MediaType.APPLICATION_JSON)
                .body(ApiResponse.error(405, "METHOD_NOT_ALLOWED", "Phương thức HTTP không được hỗ trợ"));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNotFound(NoResourceFoundException ex) {
        return toResponse(ErrorCode.NOT_FOUND);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ApiResponse<Void>> handleAuthentication(AuthenticationException ex) {
        return toResponse(ErrorCode.UNAUTHORIZED);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiResponse<Void>> handleAccessDenied(
            AccessDeniedException ex, HttpServletRequest request) {
        return toResponse(isCreateRoom(request) ? ErrorCode.ROOM_CREATE_FORBIDDEN : ErrorCode.FORBIDDEN);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleUnexpected(Exception ex) {
        log.error("Unhandled error", ex);
        return toResponse(ErrorCode.INTERNAL_ERROR);
    }

    @Override
    public void commence(HttpServletRequest request,
                         HttpServletResponse response,
                         AuthenticationException authException) throws IOException {
        writeSecurityError(response, ErrorCode.UNAUTHORIZED);
    }

    @Override
    public void handle(HttpServletRequest request,
                       HttpServletResponse response,
                       AccessDeniedException accessDeniedException) throws IOException {
        writeSecurityError(response, isCreateRoom(request) ? ErrorCode.ROOM_CREATE_FORBIDDEN : ErrorCode.FORBIDDEN);
    }

    private ResponseEntity<ApiResponse<Void>> toResponse(ErrorCode code) {
        return ResponseEntity.status(code.getStatus())
                .contentType(MediaType.APPLICATION_JSON)
                .body(ApiResponse.error(code.getStatus().value(), code.getCode(), code.getMessage()));
    }

    private boolean isRegistration(HttpServletRequest request) {
        return request != null && REGISTRATION_PATH.equals(request.getRequestURI());
    }

    /** Thêm phòng chiếu bị từ chối quyền có thông báo riêng theo SRS 6.12.3. */
    private boolean isCreateRoom(HttpServletRequest request) {
        return request != null && "POST".equalsIgnoreCase(request.getMethod())
                && ADMIN_ROOMS_PATH.equals(request.getRequestURI());
    }

    /** Các API admin trả lỗi theo từng trường trong `errors`. */
    private boolean usesFieldErrors(HttpServletRequest request) {
        return isAdminEmployees(request) || (request != null && request.getRequestURI() != null
                && request.getRequestURI().startsWith(ADMIN_ROOMS_PATH));
    }

    private boolean isAdminEmployees(HttpServletRequest request) {
        return request != null && request.getRequestURI() != null
                && request.getRequestURI().startsWith(ADMIN_EMPLOYEES_PREFIX);
    }

    private void writeSecurityError(HttpServletResponse response, ErrorCode code) throws IOException {
        response.setStatus(code.getStatus().value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        objectMapper.writeValue(response.getWriter(),
                ApiResponse.error(code.getStatus().value(), code.getCode(), code.getMessage()));
    }
}
