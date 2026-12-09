package com.cgdn.cinema.modules.movie.controller;

import java.time.LocalDate;
import java.util.List;
import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.modules.movie.dto.request.MovieCreateRequest;
import com.cgdn.cinema.modules.movie.dto.request.MovieUpdateRequest;
import com.cgdn.cinema.modules.movie.dto.response.MovieAdminDetailResponse;
import com.cgdn.cinema.modules.movie.dto.response.MovieAdminResponse;
import com.cgdn.cinema.modules.movie.dto.response.RoomOptionResponse;
import com.cgdn.cinema.modules.movie.dto.response.RoomShowtimeSlotResponse;
import com.cgdn.cinema.modules.movie.service.MovieService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/admin/movies")
@RequiredArgsConstructor
@Tag(name = "Admin Movie", description = "Quản lý phim dành cho quản trị viên")
@PreAuthorize("hasRole('ADMIN')")
public class MovieAdminController {

    private final MovieService movieService;

    /** Trả danh sách phim, hỗ trợ lọc theo từ khóa, thể loại, trạng thái và phân trang. */
    @GetMapping
    @Operation(summary = "Lấy danh sách phim cho Admin (có phân trang, tìm kiếm gần đúng và lọc)")
    public ApiResponse<PageResponse<MovieAdminResponse>> getMovies(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long theLoaiId,
            @RequestParam(required = false) String status,
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ApiResponse.success(movieService.getMovies(keyword, theLoaiId, status, pageable));
    }

    /** Lấy danh sách phòng chiếu đang hoạt động cho dropdown chọn phòng. */
    @GetMapping("/rooms")
    @Operation(summary = "Lấy danh sách phòng chiếu đang hoạt động cho Admin")
    public ApiResponse<List<RoomOptionResponse>> getActiveRooms() {
        return ApiResponse.success(movieService.getActiveRoomOptions());
    }

    /** Lấy các suất chiếu đã có của một phòng trong khoảng ngày để Admin tránh xếp trùng giờ. */
    @GetMapping("/rooms/{roomId}/showtimes")
    @Operation(summary = "Lấy lịch chiếu đã có của một phòng chiếu theo khoảng ngày")
    public ApiResponse<List<RoomShowtimeSlotResponse>> getRoomShowtimes(
            @PathVariable Long roomId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate
    ) {
        return ApiResponse.success(movieService.getRoomShowtimes(roomId, fromDate, toDate));
    }

    /** Lấy chi tiết phim cho Admin để xem hoặc chỉnh sửa. */
    @GetMapping("/{id}")
    @Operation(summary = "Lấy chi tiết phim theo ID cho Admin")
    public ApiResponse<MovieAdminDetailResponse> getMovieDetail(@PathVariable Long id) {
        return ApiResponse.success(movieService.getMovieAdminDetail(id));
    }

    /** Thêm mới phim kèm upload ảnh poster lên Cloudinary và tạo suất chiếu. */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Thêm mới phim (multipart/form-data với tệp ảnh poster)")
    public ApiResponse<MovieAdminDetailResponse> createMovieMultipart(
            @Valid @ModelAttribute MovieCreateRequest request,
            @RequestPart(value = "poster", required = false) MultipartFile poster
    ) {
        return ApiResponse.success(
                HttpStatus.CREATED.value(),
                "Thêm phim mới thành công",
                movieService.createMovie(request, poster));
    }

    /** Thêm mới phim bằng JSON payload (dùng posterUrl có sẵn). */
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Thêm mới phim (JSON)")
    public ApiResponse<MovieAdminDetailResponse> createMovieJson(
            @Valid @RequestBody MovieCreateRequest request
    ) {
        return ApiResponse.success(
                HttpStatus.CREATED.value(),
                "Thêm phim mới thành công",
                movieService.createMovie(request, null));
    }

    /** Cập nhật thông tin phim (multipart/form-data, hỗ trợ đổi ảnh poster qua Cloudinary). */
    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Chỉnh sửa thông tin phim (multipart/form-data với tệp ảnh poster)")
    public ApiResponse<MovieAdminDetailResponse> updateMovieMultipart(
            @PathVariable Long id,
            @Valid @ModelAttribute MovieUpdateRequest request,
            @RequestPart(value = "poster", required = false) MultipartFile poster
    ) {
        return ApiResponse.success(
                "Cập nhật thông tin phim thành công",
                movieService.updateMovie(id, request, poster));
    }

    /** Cập nhật thông tin phim bằng JSON payload. */
    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Chỉnh sửa thông tin phim (JSON)")
    public ApiResponse<MovieAdminDetailResponse> updateMovieJson(
            @PathVariable Long id,
            @Valid @RequestBody MovieUpdateRequest request
    ) {
        return ApiResponse.success(
                "Cập nhật thông tin phim thành công",
                movieService.updateMovie(id, request, null));
    }

    /** Chuyển phim sang trạng thái ngừng chiếu mà không xóa dữ liệu lịch sử. */
    @DeleteMapping("/{id}")
    @Operation(summary = "Ngừng chiếu phim (xóa mềm)")
    public ApiResponse<Void> deleteMovie(@PathVariable Long id) {
        movieService.deleteMovie(id);
        return ApiResponse.success("Ngừng chiếu bộ phim thành công", null);
    }
}

