package com.cgdn.cinema.modules.movie.dto.request;

import com.cgdn.cinema.common.enums.AgeRating;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;

/** Dữ liệu đầu vào khi Admin cập nhật thông tin phim. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MovieUpdateRequest implements MovieAdminPayload {

    @NotBlank(message = "Vui lòng nhập tên phim")
    @Size(max = 255, message = "Tên phim không được vượt quá 255 ký tự")
    private String tenPhim;

    @NotNull(message = "Vui lòng chọn ngày khởi chiếu")
    private LocalDate ngayKhoiChieu;

    @NotNull(message = "Vui lòng chọn ngày kết thúc")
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

    @NotNull(message = "Vui lòng chọn nhãn độ tuổi")
    private AgeRating nhanTuoi;

    @NotBlank(message = "Vui lòng nhập đường dẫn trailer")
    @Size(max = 500, message = "Đường dẫn trailer không được vượt quá 500 ký tự")
    private String trailerUrl;

    @NotBlank(message = "Vui lòng chọn hoặc nhập đường dẫn poster")
    @Size(max = 500, message = "Đường dẫn poster không được vượt quá 500 ký tự")
    private String posterUrl;

    @NotBlank(message = "Vui lòng nhập nội dung phim")
    private String noiDung;

    @NotEmpty(message = "Vui lòng chọn ít nhất một thể loại")
    private List<Long> theLoaiIds;

    /** Tùy chọn cập nhật trạng thái lưu (1: hoạt động, 2: ngừng chiếu). */
    private Integer trangThai;
}
