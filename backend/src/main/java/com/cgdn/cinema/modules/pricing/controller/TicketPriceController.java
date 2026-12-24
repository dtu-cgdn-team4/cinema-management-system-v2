package com.cgdn.cinema.modules.pricing.controller;

import java.util.List;
import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.pricing.dto.request.TicketPriceRequest;
import com.cgdn.cinema.modules.pricing.dto.response.TicketPriceResponse;
import com.cgdn.cinema.modules.pricing.service.TicketPriceAdminService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@Tag(name = "Ticket Pricing", description = "Tra cứu và quản lý cấu hình giá vé")
public class TicketPriceController {

    private final TicketPriceAdminService service;

    @DeleteMapping("/api/v1/admin/ticket-prices/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete ticket price configuration")
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }

    @GetMapping("/api/v1/ticket-prices")
    @Operation(summary = "Lấy danh sách cấu hình giá đang áp dụng cho người dùng")
    public ApiResponse<List<TicketPriceResponse>> getPublicList() {
        return ApiResponse.success("Lấy danh sách giá vé thành công", service.getActiveTicketPrices());
    }

    @GetMapping("/api/v1/admin/ticket-prices")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Lấy tất cả cấu hình giá vé cho quản trị")
    public ApiResponse<List<TicketPriceResponse>> getAdminList() {
        return ApiResponse.success("Lấy danh sách cấu hình thành công", service.getTicketPrices());
    }

    @GetMapping("/api/v1/admin/ticket-prices/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Lấy chi tiết cấu hình giá vé")
    public ApiResponse<TicketPriceResponse> getById(@PathVariable Long id) {
        return ApiResponse.success("Lấy cấu hình giá vé thành công", service.getTicketPrice(id));
    }

    @PutMapping("/api/v1/admin/ticket-prices/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Cập nhật cấu hình giá vé")
    public ApiResponse<TicketPriceResponse> update(
            @PathVariable Long id, @Valid @RequestBody TicketPriceRequest request) {
        return ApiResponse.success("Cập nhật cấu hình giá vé thành công", service.update(id, request));
    }
}
