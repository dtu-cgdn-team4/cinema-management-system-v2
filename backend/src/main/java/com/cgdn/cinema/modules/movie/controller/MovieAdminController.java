package com.cgdn.cinema.modules.movie.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.modules.movie.dto.request.MovieCreateRequest;
import com.cgdn.cinema.modules.movie.dto.request.MovieUpdateRequest;
import com.cgdn.cinema.modules.movie.dto.response.MovieAdminDetailResponse;
import com.cgdn.cinema.modules.movie.dto.response.MovieAdminResponse;
import com.cgdn.cinema.modules.movie.service.MovieService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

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

    /** Lấy chi tiết phim cho Admin để xem hoặc chỉnh sửa. */
    @GetMapping("/{id}")
    @Operation(summary = "Lấy chi tiết phim theo ID cho Admin")
    public ApiResponse<MovieAdminDetailResponse> getMovieDetail(@PathVariable Long id) {
        return ApiResponse.success(movieService.getMovieAdminDetail(id));
    }

    /** Thêm mới phim vào danh sách quản lý. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Thêm mới phim")
    public ApiResponse<MovieAdminDetailResponse> createMovie(@Valid @RequestBody MovieCreateRequest request) {
        return ApiResponse.success(
                HttpStatus.CREATED.value(),
                "Thêm phim mới thành công",
                movieService.createMovie(request));
    }

    /** Cập nhật thông tin phim theo ID. */
    @PutMapping("/{id}")
    @Operation(summary = "Chỉnh sửa thông tin phim")
    public ApiResponse<MovieAdminDetailResponse> updateMovie(
            @PathVariable Long id,
            @Valid @RequestBody MovieUpdateRequest request
    ) {
        return ApiResponse.success(
                "Cập nhật thông tin phim thành công",
                movieService.updateMovie(id, request));
    }

    /** Chuyển phim sang trạng thái ngừng chiếu mà không xóa dữ liệu lịch sử. */
    @DeleteMapping("/{id}")
    @Operation(summary = "Ngừng chiếu phim (xóa mềm)")
    public ApiResponse<Void> deleteMovie(@PathVariable Long id) {
        movieService.deleteMovie(id);
        return ApiResponse.success("Ngừng chiếu bộ phim thành công", null);
    }
}

