package com.cgdn.cinema.modules.promotion.dto.request;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import com.cgdn.cinema.common.enums.DiscountType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.springframework.format.annotation.DateTimeFormat;

/**
 * Payload tạo mới / cập nhật chương trình khuyến mãi và mã giảm giá (Task 6.15).
 * Hỗ trợ cả JSON và multipart/form-data (khi upload kèm file ảnh banner).
 */
@Getter
@Setter
public class PromotionAdminRequest {

    /** Mã giảm giá (bắt buộc khi autoApplied = false; tự động chuyển về null khi autoApplied = true). */
    @Size(max = 50, message = "Mã khuyến mãi không được vượt quá 50 ký tự")
    private String code;

    @NotBlank(message = "Vui lòng nhập tiêu đề chương trình khuyến mãi")
    @Size(max = 255, message = "Tiêu đề không được vượt quá 255 ký tự")
    private String title;

    @NotBlank(message = "Vui lòng nhập nội dung mô tả khuyến mãi")
    @Size(max = 5000, message = "Nội dung không được vượt quá 5000 ký tự")
    private String content;

    /** URL ảnh banner có sẵn (không bắt buộc nếu gửi kèm file ảnh multipart). */
    @Size(max = 500, message = "Đường dẫn hình ảnh không được vượt quá 500 ký tự")
    private String imageUrl;

    @NotNull(message = "Vui lòng chọn loại giảm giá")
    private DiscountType discountType;

    @NotNull(message = "Vui lòng nhập mức giảm giá")
    @DecimalMin(value = "1", message = "Mức giảm giá phải lớn hơn 0")
    private BigDecimal discountValue;

    @NotNull(message = "Vui lòng chọn thời gian bắt đầu")
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    private LocalDateTime startTime;

    @NotNull(message = "Vui lòng chọn thời gian kết thúc")
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    private LocalDateTime endTime;

    /** true: tự động áp dụng khi đủ điều kiện; false: khách phải nhập mã giảm giá. */
    private Boolean autoApplied = Boolean.FALSE;

    /** 1: đang hoạt động, 2: đã ngừng áp dụng (xóa mềm). */
    private Integer status = 1;

    /** Danh sách thứ áp dụng theo chuẩn ISO (1 = Thứ 2, ..., 7 = CN). Rỗng = áp dụng mọi ngày. */
    private List<Integer> daysOfWeek;
}
