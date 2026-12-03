package com.cgdn.cinema.modules.employee.exception;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.employee.controller.AdminEmployeeController;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice(assignableTypes = AdminEmployeeController.class)
@Order(Ordered.HIGHEST_PRECEDENCE)
public class EmployeeExceptionHandler {

    @ExceptionHandler(EmployeeConflictException.class)
    public ResponseEntity<ApiResponse<Void>> handleConflict(EmployeeConflictException exception) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(ApiResponse.error(HttpStatus.CONFLICT.value(), "EMPLOYEE_CONFLICT", exception.getMessage()));
    }
}
