package com.cgdn.cinema.modules.movie;

import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.AgeRating;
import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.infrastructure.storage.PosterStorageService;
import com.cgdn.cinema.infrastructure.storage.PosterUploadResult;
import com.cgdn.cinema.modules.cinema.entity.Cinema;
import com.cgdn.cinema.modules.cinema.repository.CinemaRepository;
import com.cgdn.cinema.modules.movie.dto.request.MovieCreateRequest;
import com.cgdn.cinema.modules.movie.dto.request.MovieUpdateRequest;
import com.cgdn.cinema.modules.movie.entity.Genre;
import com.cgdn.cinema.modules.movie.entity.Movie;
import com.cgdn.cinema.modules.movie.repository.GenreRepository;
import com.cgdn.cinema.modules.movie.repository.MovieRepository;
import com.cgdn.cinema.modules.room.entity.Room;
import com.cgdn.cinema.modules.room.repository.RoomRepository;
import com.cgdn.cinema.modules.showtime.entity.Showtime;
import com.cgdn.cinema.modules.showtime.repository.ShowtimeRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.firebase.auth.FirebaseAuth;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:movie_admin_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@WithMockUser(roles = "ADMIN")
class MovieAdminControllerTest {

    @MockitoBean
    FirebaseAuth firebaseAuth;

    @MockitoBean
    PosterStorageService posterStorageService;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private MovieRepository movieRepository;

    @Autowired
    private GenreRepository genreRepository;

    @Autowired
    private CinemaRepository cinemaRepository;

    @Autowired
    private RoomRepository roomRepository;

    @Autowired
    private ShowtimeRepository showtimeRepository;

    @Autowired
    private ObjectMapper objectMapper;

    private Movie testMovie;
    private Genre actionGenre;
    private Genre sciFiGenre;
    private Room testRoom;

    @BeforeEach
    void setUp() {
        // Tạo dữ liệu phim riêng cho từng ca kiểm thử, tránh phụ thuộc dữ liệu của lần chạy trước.
        showtimeRepository.deleteAll();
        movieRepository.deleteAll();
        genreRepository.deleteAll();
        roomRepository.deleteAll();
        cinemaRepository.deleteAll();

        Cinema cinema = new Cinema();
        cinema.setName("Galaxy Landmark 81");
        cinema.setCity("TP. Hồ Chí Minh");
        cinema.setAddress("720A Điện Biên Phủ");
        cinema.setPhone("02873002222");
        cinema.setOpenTime(LocalTime.of(8, 0));
        cinema.setCloseTime(LocalTime.of(23, 30));
        cinema.setImageUrl("https://image.com/cinema.jpg");
        cinema.setStatus(RecordStatus.ACTIVE.getCode());
        cinema = cinemaRepository.save(cinema);

        testRoom = new Room();
        testRoom.setCinema(cinema);
        testRoom.setName("PC001");
        testRoom.setRowCount(5);
        testRoom.setColumnCount(8);
        testRoom.setStatus(RecordStatus.ACTIVE.getCode());
        testRoom = roomRepository.save(testRoom);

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
    @DisplayName("POST /api/admin/movies - Thêm phim mới thành công bằng JSON kèm tạo suất chiếu (201)")
    void testCreateMovieSuccess() throws Exception {
        LocalDate start = LocalDate.now(AppConstants.ZONE).plusDays(1);
        LocalDate end = LocalDate.now(AppConstants.ZONE).plusDays(2);
        MovieCreateRequest request = MovieCreateRequest.builder()
                .tenPhim("The Clone Wars")
                .ngayKhoiChieu(start)
                .ngayKetThuc(end)
                .dienVien("Matt Lanter, Ashley Eckstein")
                .hangSanXuat("Lucasfilm")
                .daoDien("Dave Filoni")
                .thoiLuong(130)
                .phienBan("2D")
                .nhanTuoi(AgeRating.T13)
                .trailerUrl("https://youtube.com/watch?v=clonewars")
                .posterUrl("https://image.com/clonewars.jpg")
                .noiDung("Nội dung phim Star Wars...")
                .theLoaiIds(List.of(actionGenre.getId(), sciFiGenre.getId()))
                .phongChieuId(testRoom.getId())
                .lichChieu(List.of("08:30", "13:45"))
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
                .andExpect(jsonPath("$.data.theLoaiIds", hasSize(2)))
                .andExpect(jsonPath("$.data.tongSuatChieu").value(4));
    }

    @Test
    @DisplayName("POST /api/admin/movies (multipart) - Upload poster lên Cloudinary và tạo phim thành công (201)")
    void testCreateMovieMultipartWithCloudinarySuccess() throws Exception {
        when(posterStorageService.uploadMoviePoster(any(), any()))
                .thenReturn(new PosterUploadResult("https://res.cloudinary.com/demo/image/upload/poster.png", "cinema/movies/posters/poster"));

        byte[] pngHeader = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x01};
        MockMultipartFile posterFile = new MockMultipartFile(
                "poster", "poster.png", MediaType.IMAGE_PNG_VALUE, pngHeader);

        LocalDate start = LocalDate.now(AppConstants.ZONE).plusDays(3);
        mockMvc.perform(multipart("/api/admin/movies")
                        .file(posterFile)
                        .param("tenPhim", "Phim Upload Cloudinary")
                        .param("ngayKhoiChieu", start.toString())
                        .param("ngayKetThuc", start.toString())
                        .param("dienVien", "Diễn viên A, Diễn viên B")
                        .param("hangSanXuat", "Galaxy Studio")
                        .param("daoDien", "Đạo diễn A")
                        .param("thoiLuong", "120")
                        .param("phienBan", "2D")
                        .param("nhanTuoi", "T16")
                        .param("trailerUrl", "https://youtube.com/watch?v=abc")
                        .param("noiDung", "Nội dung phim hấp dẫn")
                        .param("theLoaiIds", actionGenre.getId().toString())
                        .param("phongChieuId", testRoom.getId().toString())
                        .param("lichChieu", "09:00", "14:00"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(201))
                .andExpect(jsonPath("$.data.posterUrl").value("https://res.cloudinary.com/demo/image/upload/poster.png"))
                .andExpect(jsonPath("$.data.tongSuatChieu").value(2));

        verify(posterStorageService).uploadMoviePoster(any(), any());
    }

    @Test
    @DisplayName("POST /api/admin/movies - Lỗi 409 khi giờ chiếu trùng với suất chiếu đã có trong phòng")
    void testCreateMovieShowtimeConflictWithExistingShowtime() throws Exception {
        LocalDate targetDate = LocalDate.now(AppConstants.ZONE).plusDays(5);
        Showtime existing = new Showtime();
        existing.setMovieId(testMovie.getId());
        existing.setRoom(testRoom);
        existing.setStartTime(LocalDateTime.of(targetDate, LocalTime.of(10, 0)));
        existing.setEndTime(LocalDateTime.of(targetDate, LocalTime.of(12, 30)));
        existing.setStatus(RecordStatus.ACTIVE.getCode());
        showtimeRepository.save(existing);

        MovieCreateRequest request = MovieCreateRequest.builder()
                .tenPhim("Phim Trùng Lịch")
                .ngayKhoiChieu(targetDate)
                .ngayKetThuc(targetDate)
                .dienVien("Diễn viên A")
                .hangSanXuat("Hãng A")
                .daoDien("Đạo diễn A")
                .thoiLuong(120)
                .nhanTuoi(AgeRating.P)
                .trailerUrl("https://youtube.com/trailer")
                .posterUrl("https://image.com/poster.jpg")
                .noiDung("Nội dung")
                .theLoaiIds(List.of(actionGenre.getId()))
                .phongChieuId(testRoom.getId())
                .lichChieu(List.of("11:00"))
                .build();

        mockMvc.perform(post("/api/admin/movies")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("SHOWTIME_CONFLICT"));
    }

    @Test
    @DisplayName("POST /api/admin/movies - Lỗi 409 khi các giờ chiếu trong cùng request tự trùng nhau")
    void testCreateMovieInternalShowtimeConflict() throws Exception {
        LocalDate targetDate = LocalDate.now(AppConstants.ZONE).plusDays(6);
        MovieCreateRequest request = MovieCreateRequest.builder()
                .tenPhim("Phim Tự Trùng Giờ")
                .ngayKhoiChieu(targetDate)
                .ngayKetThuc(targetDate)
                .dienVien("Diễn viên A")
                .hangSanXuat("Hãng A")
                .daoDien("Đạo diễn A")
                .thoiLuong(120)
                .nhanTuoi(AgeRating.P)
                .trailerUrl("https://youtube.com/trailer")
                .posterUrl("https://image.com/poster.jpg")
                .noiDung("Nội dung")
                .theLoaiIds(List.of(actionGenre.getId()))
                .phongChieuId(testRoom.getId())
                .lichChieu(List.of("08:30", "10:00"))
                .build();

        mockMvc.perform(post("/api/admin/movies")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("SHOWTIME_CONFLICT"));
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
                .phongChieuId(testRoom.getId())
                .lichChieu(List.of("08:30"))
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
                .phongChieuId(testRoom.getId())
                .lichChieu(List.of("08:30"))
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
                .phongChieuId(testRoom.getId())
                .lichChieu(List.of("08:30"))
                .build();

        mockMvc.perform(post("/api/admin/movies")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("PUT /api/admin/movies/{id} - Cập nhật thông tin phim bằng JSON (giữ nguyên poster cũ nếu không gửi)")
    void testUpdateMovieJsonKeepExistingPosterAndUpdateShowtimes() throws Exception {
        LocalDate start = LocalDate.now(AppConstants.ZONE).plusDays(2);
        MovieUpdateRequest request = MovieUpdateRequest.builder()
                .tenPhim("Dune 2 — Bản Cập Nhật")
                .ngayKhoiChieu(start)
                .ngayKetThuc(start)
                .dienVien("Timothée Chalamet, Zendaya, Rebecca Ferguson")
                .hangSanXuat("Warner Bros.")
                .daoDien("Denis Villeneuve")
                .thoiLuong(170)
                .phienBan("2D")
                .nhanTuoi(AgeRating.T18)
                .trailerUrl("https://youtube.com/updated-trailer")
                .noiDung("Nội dung đã cập nhật")
                .theLoaiIds(List.of(sciFiGenre.getId()))
                .phongChieuId(testRoom.getId())
                .lichChieu(List.of("10:00", "16:00"))
                .trangThai(RecordStatus.ACTIVE.getCode())
                .build();

        mockMvc.perform(put("/api/admin/movies/" + testMovie.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.message").value("Cập nhật thông tin phim thành công"))
                .andExpect(jsonPath("$.data.tenPhim").value("Dune 2 — Bản Cập Nhật"))
                .andExpect(jsonPath("$.data.posterUrl").value("https://image.com/poster.jpg"))
                .andExpect(jsonPath("$.data.thoiLuong").value(170))
                .andExpect(jsonPath("$.data.nhanTuoi").value("T18"))
                .andExpect(jsonPath("$.data.tongSuatChieu").value(2));
    }

    @Test
    @DisplayName("PUT /api/admin/movies/{id} (multipart) - Đổi poster qua Cloudinary thành công")
    void testUpdateMovieMultipartWithCloudinary() throws Exception {
        when(posterStorageService.uploadMoviePoster(any(), any()))
                .thenReturn(new PosterUploadResult("https://res.cloudinary.com/demo/image/upload/new-poster.png", "cinema/movies/posters/new"));

        byte[] pngHeader = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x01};
        MockMultipartFile newPoster = new MockMultipartFile(
                "poster", "new-poster.png", MediaType.IMAGE_PNG_VALUE, pngHeader);

        mockMvc.perform(multipart("/api/admin/movies/" + testMovie.getId())
                        .file(newPoster)
                        .with(req -> {
                            req.setMethod("PUT");
                            return req;
                        })
                        .param("tenPhim", "Dune 2 — Poster Mới")
                        .param("ngayKhoiChieu", testMovie.getReleaseDate().toString())
                        .param("ngayKetThuc", testMovie.getEndDate().toString())
                        .param("dienVien", "Timothée Chalamet")
                        .param("hangSanXuat", "Warner Bros.")
                        .param("daoDien", "Denis Villeneuve")
                        .param("thoiLuong", "166")
                        .param("phienBan", "2D")
                        .param("nhanTuoi", "T16")
                        .param("trailerUrl", "https://youtube.com/trailer")
                        .param("noiDung", "Nội dung cập nhật")
                        .param("theLoaiIds", actionGenre.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tenPhim").value("Dune 2 — Poster Mới"))
                .andExpect(jsonPath("$.data.posterUrl").value("https://res.cloudinary.com/demo/image/upload/new-poster.png"));

        verify(posterStorageService).uploadMoviePoster(any(), any());
    }

    @Test
    @DisplayName("PUT /api/admin/movies/{id} - Lỗi 409 khi giờ chiếu cập nhật trùng với suất chiếu phim khác trong phòng")
    void testUpdateMovieShowtimeConflict() throws Exception {
        LocalDate targetDate = LocalDate.now(AppConstants.ZONE).plusDays(7);
        Movie otherMovie = new Movie();
        otherMovie.setTitle("Phim Khác");
        otherMovie.setDuration(120);
        otherMovie.setAgeRating(AgeRating.P);
        otherMovie.setReleaseDate(targetDate);
        otherMovie.setEndDate(targetDate);
        otherMovie.setDirector("Đạo diễn");
        otherMovie.setActors("Diễn viên");
        otherMovie.setProductionCompany("Hãng");
        otherMovie.setTrailerUrl("https://youtube.com/t");
        otherMovie.setPosterUrl("https://image.com/p.jpg");
        otherMovie.setDescription("Nội dung");
        otherMovie.setStatus(RecordStatus.ACTIVE.getCode());
        otherMovie = movieRepository.save(otherMovie);

        Showtime otherShowtime = new Showtime();
        otherShowtime.setMovieId(otherMovie.getId());
        otherShowtime.setRoom(testRoom);
        otherShowtime.setStartTime(LocalDateTime.of(targetDate, LocalTime.of(14, 0)));
        otherShowtime.setEndTime(LocalDateTime.of(targetDate, LocalTime.of(16, 15)));
        otherShowtime.setStatus(RecordStatus.ACTIVE.getCode());
        showtimeRepository.save(otherShowtime);

        MovieUpdateRequest request = MovieUpdateRequest.builder()
                .tenPhim("Dune 2 — Trùng Lịch")
                .ngayKhoiChieu(targetDate)
                .ngayKetThuc(targetDate)
                .dienVien("Timothée Chalamet")
                .hangSanXuat("Warner Bros.")
                .daoDien("Denis Villeneuve")
                .thoiLuong(120)
                .trailerUrl("https://youtube.com/t")
                .noiDung("Nội dung")
                .theLoaiIds(List.of(actionGenre.getId()))
                .phongChieuId(testRoom.getId())
                .lichChieu(List.of("15:00"))
                .build();

        mockMvc.perform(put("/api/admin/movies/" + testMovie.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("SHOWTIME_CONFLICT"));
    }

    @Test
    @DisplayName("PUT /api/admin/movies/{id} - Lỗi 404 khi không tìm thấy phim")
    void testUpdateMovieNotFound() throws Exception {
        MovieUpdateRequest request = MovieUpdateRequest.builder()
                .tenPhim("Không tồn tại")
                .ngayKhoiChieu(LocalDate.now(AppConstants.ZONE))
                .ngayKetThuc(LocalDate.now(AppConstants.ZONE).plusDays(10))
                .dienVien("A")
                .hangSanXuat("B")
                .daoDien("C")
                .thoiLuong(100)
                .nhanTuoi(AgeRating.P)
                .trailerUrl("https://youtube.com/t")
                .posterUrl("https://image.com/p.jpg")
                .noiDung("Nội dung")
                .theLoaiIds(List.of(actionGenre.getId()))
                .build();

        mockMvc.perform(put("/api/admin/movies/999999")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isNotFound());
    }
}

