package com.cgdn.cinema.modules.movie.dto.request;

import com.cgdn.cinema.common.enums.AgeRating;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;
import java.util.List;

/** Dữ liệu đầu vào khi Admin thêm phim mới (hỗ trợ cả multipart/form-data và JSON). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MovieCreateRequest implements MovieAdminPayload {

    @NotBlank(message = "Vui lòng nhập tên phim")
    @Size(max = 255, message = "Tên phim không được vượt quá 255 ký tự")
    private String tenPhim;

    @NotNull(message = "Vui lòng chọn ngày khởi chiếu")
    @DateTimeFormat(pattern = "yyyy-M-d")
    private LocalDate ngayKhoiChieu;

    @NotNull(message = "Vui lòng chọn ngày kết thúc")
    @DateTimeFormat(pattern = "yyyy-M-d")
    private LocalDate ngayKetThuc;

    @NotBlank(message = "Vui lòng nhập danh sách diễn viên")
    @Size(max = 1000, message = "Danh sách diễn viên không được vượt quá 1000 ký tự")
    private String dienVien;

    @NotBlank(message = "Vui lòng nhập hãng sản xuất")
    @Size(max = 255, message = "Hãng sản xuất không được vượt quá 255 ký tự")
    private String hangSanXuat;

    @NotBlank(message = "Vui lòng nhập tên đạo diễn")
    @Size(max = 255, message = "Tên đạo diễn không được vượt quá 255 ký tự")
    private String daoDien;

    @NotNull(message = "Vui lòng nhập thời lượng phim")
    @Min(value = 1, message = "Thời lượng phim phải lớn hơn 0 phút")
    @Max(value = 600, message = "Thời lượng phim không được vượt quá 600 phút")
    private Integer thoiLuong;

    @Pattern(regexp = "2D|3D", message = "Phiên bản phim chỉ chấp nhận 2D hoặc 3D")
    @Builder.Default
    private String phienBan = "2D";

    /** Nhãn độ tuổi (P, K, T13, T16, T18); mặc định P nếu form không gửi. */
    @Builder.Default
    private AgeRating nhanTuoi = AgeRating.P;

    @NotBlank(message = "Vui lòng nhập đường dẫn trailer")
    @Size(max = 500, message = "Đường dẫn trailer không được vượt quá 500 ký tự")
    private String trailerUrl;

    /** Đường dẫn poster (dùng khi không upload file poster qua multipart). */
    @Size(max = 500, message = "Đường dẫn poster không được vượt quá 500 ký tự")
    private String posterUrl;

    @NotBlank(message = "Vui lòng nhập nội dung phim")
    private String noiDung;

    @NotEmpty(message = "Vui lòng chọn ít nhất một thể loại")
    private List<Long> theLoaiIds;

    @NotNull(message = "Vui lòng chọn phòng chiếu")
    private Long phongChieuId;

    /** Danh sách giờ chiếu (HH:mm hoặc yyyy-MM-ddTHH:mm). */
    @NotEmpty(message = "Vui lòng thêm ít nhất một giờ chiếu")
    private List<String> lichChieu;
}
