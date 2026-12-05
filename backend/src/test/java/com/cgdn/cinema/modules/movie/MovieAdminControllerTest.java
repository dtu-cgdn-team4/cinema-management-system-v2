package com.cgdn.cinema.modules.movie;

import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.AgeRating;
import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.modules.movie.dto.request.MovieCreateRequest;
import com.cgdn.cinema.modules.movie.entity.Genre;
import com.cgdn.cinema.modules.movie.entity.Movie;
import com.cgdn.cinema.modules.movie.repository.GenreRepository;
import com.cgdn.cinema.modules.movie.repository.MovieRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.firebase.auth.FirebaseAuth;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@WithMockUser(roles = "ADMIN")
class MovieAdminControllerTest {

    @MockitoBean
    FirebaseAuth firebaseAuth;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private MovieRepository movieRepository;

    @Autowired
    private GenreRepository genreRepository;

    @Autowired
    private ObjectMapper objectMapper;

    private Movie testMovie;
    private Genre actionGenre;
    private Genre sciFiGenre;

    @BeforeEach
    void setUp() {
        // Tạo dữ liệu phim riêng cho từng ca kiểm thử, tránh phụ thuộc dữ liệu của lần chạy trước.
        movieRepository.deleteAll();
        genreRepository.deleteAll();

        actionGenre = new Genre();
        actionGenre.setName("Hành động");
        actionGenre = genreRepository.save(actionGenre);

        sciFiGenre = new Genre();
        sciFiGenre.setName("Khoa học viễn tưởng");
        sciFiGenre = genreRepository.save(sciFiGenre);

        testMovie = new Movie();
        testMovie.setTitle("Dune: Hành Tinh Cát — Phần 2");
        testMovie.setDuration(166);
        testMovie.setAgeRating(AgeRating.T16);
        testMovie.setReleaseDate(LocalDate.now(AppConstants.ZONE).minusDays(5));
        testMovie.setEndDate(LocalDate.now(AppConstants.ZONE).plusDays(30));
        testMovie.setDirector("Denis Villeneuve");
        testMovie.setActors("Timothée Chalamet, Zendaya");
        testMovie.setProductionCompany("Legendary Pictures");
        testMovie.setTrailerUrl("https://youtube.com/trailer");
        testMovie.setPosterUrl("https://image.com/poster.jpg");
        testMovie.setDescription("Nội dung phim viễn tưởng...");
        testMovie.setStatus(RecordStatus.ACTIVE.getCode());
        testMovie.setGenres(Set.of(actionGenre, sciFiGenre));
        testMovie = movieRepository.save(testMovie);
    }

    @Test
    @WithMockUser(roles = "KHACH_HANG")
    @DisplayName("GET /api/admin/movies - Từ chối người dùng không có quyền Admin")
    void testGetMoviesForbiddenForNonAdmin() throws Exception {
        mockMvc.perform(get("/api/admin/movies"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("GET /api/admin/movies - Lấy danh sách phim thành công")
    void testGetMovies() throws Exception {
        mockMvc.perform(get("/api/admin/movies")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data.content", hasSize(1)))
                .andExpect(jsonPath("$.data.content[0].tenPhim").value("Dune: Hành Tinh Cát — Phần 2"))
                .andExpect(jsonPath("$.data.content[0].dinhDang").value("2D"))
                .andExpect(jsonPath("$.data.content[0].trangThaiHienThi").value("DANG_CHIEU"));
    }

    @Test
    @DisplayName("GET /api/admin/movies?keyword=Dune - Tìm kiếm theo từ khóa")
    void testSearchMovieByKeyword() throws Exception {
        mockMvc.perform(get("/api/admin/movies")
                        .param("keyword", "Dune")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(1)));

        mockMvc.perform(get("/api/admin/movies")
                        .param("keyword", "Không tồn tại")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content", hasSize(0)));
    }

    @Test
    @DisplayName("DELETE /api/admin/movies/{id} - Xóa mềm phim thành công (trang_thai = 2)")
    void testDeleteMovie() throws Exception {
        mockMvc.perform(delete("/api/admin/movies/" + testMovie.getId())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.message").value("Ngừng chiếu bộ phim thành công"));

        Movie updated = movieRepository.findById(testMovie.getId()).orElseThrow();
        assertEquals(2, updated.getStatus(), "Trạng thái sau xóa mềm phải là 2 (Ngừng chiếu)");
    }

    @Test
    @DisplayName("DELETE /api/admin/movies/{id} - Lỗi 404 khi không tìm thấy phim")
    void testDeleteMovieNotFound() throws Exception {
        mockMvc.perform(delete("/api/admin/movies/999999")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("POST /api/admin/movies - Thêm phim mới thành công (201)")
    void testCreateMovieSuccess() throws Exception {
        MovieCreateRequest request = MovieCreateRequest.builder()
                .tenPhim("The Clone Wars")
                .ngayKhoiChieu(LocalDate.now(AppConstants.ZONE).plusDays(1))
                .ngayKetThuc(LocalDate.now(AppConstants.ZONE).plusDays(30))
                .dienVien("Matt Lanter, Ashley Eckstein")
                .hangSanXuat("Lucasfilm")
                .daoDien("Dave Filoni")
                .thoiLuong(130)
                .nhanTuoi(AgeRating.T13)
                .trailerUrl("https://youtube.com/watch?v=clonewars")
                .posterUrl("https://image.com/clonewars.jpg")
                .noiDung("Nội dung phim Star Wars...")
                .theLoaiIds(List.of(actionGenre.getId(), sciFiGenre.getId()))
                .build();

        mockMvc.perform(post("/api/admin/movies")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(201))
                .andExpect(jsonPath("$.message").value("Thêm phim mới thành công"))
                .andExpect(jsonPath("$.data.tenPhim").value("The Clone Wars"))
                .andExpect(jsonPath("$.data.trangThai").value(1))
                .andExpect(jsonPath("$.data.trangThaiHienThi").value("SAP_CHIEU"))
                .andExpect(jsonPath("$.data.theLoaiIds", hasSize(2)));
    }

    @Test
    @DisplayName("POST /api/admin/movies - Lỗi 400 khi thiếu trường bắt buộc hoặc ngày kết thúc nhỏ hơn ngày khởi chiếu")
    void testCreateMovieValidationErrors() throws Exception {
        MovieCreateRequest invalidDateRequest = MovieCreateRequest.builder()
                .tenPhim("Phim Lỗi Ngày")
                .ngayKhoiChieu(LocalDate.now(AppConstants.ZONE).plusDays(10))
                .ngayKetThuc(LocalDate.now(AppConstants.ZONE).plusDays(5))
                .dienVien("Diễn viên A")
                .hangSanXuat("Hãng A")
                .daoDien("Đạo diễn A")
                .thoiLuong(120)
                .nhanTuoi(AgeRating.P)
                .trailerUrl("https://youtube.com/trailer")
                .posterUrl("https://image.com/poster.jpg")
                .noiDung("Nội dung")
                .theLoaiIds(List.of(actionGenre.getId()))
                .build();

        mockMvc.perform(post("/api/admin/movies")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidDateRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        MovieCreateRequest missingFieldsRequest = new MovieCreateRequest();
        mockMvc.perform(post("/api/admin/movies")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(missingFieldsRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400))
                .andExpect(jsonPath("$.data.tenPhim").exists());
    }

    @Test
    @DisplayName("POST /api/admin/movies - Lỗi 400 khi thể loại không tồn tại")
    void testCreateMovieGenreNotFound() throws Exception {
        MovieCreateRequest request = MovieCreateRequest.builder()
                .tenPhim("Phim Lỗi Thể Loại")
                .ngayKhoiChieu(LocalDate.now(AppConstants.ZONE))
                .ngayKetThuc(LocalDate.now(AppConstants.ZONE).plusDays(10))
                .dienVien("Diễn viên A")
                .hangSanXuat("Hãng A")
                .daoDien("Đạo diễn A")
                .thoiLuong(120)
                .nhanTuoi(AgeRating.P)
                .trailerUrl("https://youtube.com/trailer")
                .posterUrl("https://image.com/poster.jpg")
                .noiDung("Nội dung")
                .theLoaiIds(List.of(999999L))
                .build();

        mockMvc.perform(post("/api/admin/movies")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("GENRE_NOT_FOUND"));
    }

    @Test
    @WithMockUser(roles = "KHACH_HANG")
    @DisplayName("POST /api/admin/movies - Từ chối người dùng không có quyền Admin")
    void testCreateMovieForbiddenForNonAdmin() throws Exception {
        MovieCreateRequest request = MovieCreateRequest.builder()
                .tenPhim("Phim kiểm tra quyền")
                .ngayKhoiChieu(LocalDate.now(AppConstants.ZONE))
                .ngayKetThuc(LocalDate.now(AppConstants.ZONE).plusDays(10))
                .dienVien("Diễn viên A")
                .hangSanXuat("Hãng A")
                .daoDien("Đạo diễn A")
                .thoiLuong(120)
                .nhanTuoi(AgeRating.P)
                .trailerUrl("https://youtube.com/trailer")
                .posterUrl("https://image.com/poster.jpg")
                .noiDung("Nội dung phim")
                .theLoaiIds(List.of(actionGenre.getId()))
                .build();

        mockMvc.perform(post("/api/admin/movies")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());
    }
}

