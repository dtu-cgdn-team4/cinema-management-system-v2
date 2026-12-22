package com.cgdn.cinema.modules.promotion.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.modules.promotion.dto.request.PromotionAdminRequest;
import com.cgdn.cinema.modules.promotion.dto.response.PromotionAdminPageResponse;
import com.cgdn.cinema.modules.promotion.dto.response.PromotionAdminResponse;
import com.cgdn.cinema.modules.promotion.service.PromotionAdminService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * REST Controller quản lý chương trình khuyến mãi và mã giảm giá dành cho Admin (Task 6.15).
 */
@RestController
@RequestMapping("/api/v1/admin/promotions")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Promotion", description = "API quản lý khuyến mãi và mã giảm giá dành cho Quản trị viên")
public class PromotionAdminController {

    private final PromotionAdminService promotionAdminService;

    @GetMapping
    @Operation(summary = "Lấy danh sách khuyến mãi cho Admin (phân trang, tìm kiếm, lọc trạng thái/loại giảm)")
    public ApiResponse<PromotionAdminPageResponse> getPromotions(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "ALL") String status,
            @RequestParam(defaultValue = "ALL") String discountType,
            @RequestParam(required = false) Boolean autoApplied,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ApiResponse.success(
                "Lấy danh sách khuyến mãi thành công",
                promotionAdminService.getPromotions(keyword, status, discountType, autoApplied, page, size));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Lấy chi tiết khuyến mãi theo ID cho Admin")
    public ApiResponse<PromotionAdminResponse> getPromotionDetail(@PathVariable Long id) {
        return ApiResponse.success(
                "Lấy chi tiết khuyến mãi thành công",
                promotionAdminService.getPromotionDetail(id));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Thêm mới khuyến mãi (multipart/form-data kèm file ảnh banner)")
    public ApiResponse<PromotionAdminResponse> createPromotionMultipart(
            @Valid @ModelAttribute PromotionAdminRequest request,
            @RequestPart(value = "image", required = false) MultipartFile image) {
        return ApiResponse.success(
                HttpStatus.CREATED.value(),
                "Thêm khuyến mãi thành công",
                promotionAdminService.createPromotion(request, image));
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Thêm mới khuyến mãi (JSON với đường dẫn ảnh có sẵn)")
    public ApiResponse<PromotionAdminResponse> createPromotionJson(
            @Valid @RequestBody PromotionAdminRequest request) {
        return ApiResponse.success(
                HttpStatus.CREATED.value(),
                "Thêm khuyến mãi thành công",
                promotionAdminService.createPromotion(request, null));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Cập nhật khuyến mãi (multipart/form-data kèm file ảnh banner mới nếu có)")
    public ApiResponse<PromotionAdminResponse> updatePromotionMultipart(
            @PathVariable Long id,
            @Valid @ModelAttribute PromotionAdminRequest request,
            @RequestPart(value = "image", required = false) MultipartFile image) {
        return ApiResponse.success(
                "Cập nhật khuyến mãi thành công",
                promotionAdminService.updatePromotion(id, request, image));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Cập nhật khuyến mãi (JSON)")
    public ApiResponse<PromotionAdminResponse> updatePromotionJson(
            @PathVariable Long id,
            @Valid @RequestBody PromotionAdminRequest request) {
        return ApiResponse.success(
                "Cập nhật khuyến mãi thành công",
                promotionAdminService.updatePromotion(id, request, null));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Ngừng áp dụng khuyến mãi (xóa mềm)")
    public ApiResponse<PromotionAdminResponse> deactivatePromotion(@PathVariable Long id) {
        return ApiResponse.success(
                "Đã ngừng áp dụng chương trình khuyến mãi",
                promotionAdminService.deactivatePromotion(id));
    }

    @PatchMapping("/{id}/restore")
    @Operation(summary = "Kích hoạt lại chương trình khuyến mãi đã ngừng áp dụng")
    public ApiResponse<PromotionAdminResponse> restorePromotion(@PathVariable Long id) {
        return ApiResponse.success(
                "Đã kích hoạt lại chương trình khuyến mãi",
                promotionAdminService.restorePromotion(id));
    }
}
