package com.cgdn.cinema.modules.room;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.infrastructure.storage.AvatarStorageService;
import com.cgdn.cinema.infrastructure.storage.PosterStorageService;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import com.cgdn.cinema.security.JwtTokenProvider;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.firebase.auth.FirebaseAuth;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** API admin quản lý phòng chiếu (SRS 6.12) chạy trên H2 với schema Flyway thật, kể cả V10. */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:admin_room_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;"
                + "CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration",
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.jpa.open-in-view=false",
        "spring.rabbitmq.listener.simple.auto-startup=false",
        "app.jwt.secret=test-only-signing-key-with-at-least-256-bits"
})
@AutoConfigureMockMvc
class AdminRoomControllerIntegrationTest {

    private static final String ROOMS = "/api/v1/admin/rooms";
    private static final String NO_CREATE_PERMISSION = "Bạn không có quyền thêm phòng chiếu.";

    @MockitoBean
    private FirebaseAuth firebaseAuth;
    @MockitoBean
    private AvatarStorageService avatarStorageService;
    @MockitoBean
    private PosterStorageService posterStorageService;

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ObjectMapper objectMapper;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;
    @Autowired
    private JwtTokenProvider jwtTokenProvider;
    @Autowired
    private JdbcTemplate jdbc;

    private Long cinemaA;
    private Long cinemaB;
    private Long inactiveCinema;
    private String adminToken;
    private String staffToken;
    private String customerToken;

    @BeforeEach
    void setUp() {
        jdbc.update("DELETE FROM ghe_suat_chieu");
        jdbc.update("DELETE FROM dat_ve");
        jdbc.update("DELETE FROM suat_chieu");
        jdbc.update("DELETE FROM phim");
        jdbc.update("DELETE FROM ghe");
        jdbc.update("DELETE FROM phong_chieu");
        jdbc.update("DELETE FROM auth_refresh_token");
        userRepository.deleteAll();
        jdbc.update("DELETE FROM rap");

        cinemaA = insertCinema("Galaxy Landmark 81", 1);
        cinemaB = insertCinema("Galaxy Đà Nẵng", 1);
        inactiveCinema = insertCinema("Galaxy Tạm Ngưng", 2);

        adminToken = token(user("admin_room", "admin_room@cinema.vn", "0905100001", "048100000001",
                Role.ADMIN, null));
        staffToken = token(user("staff_room", "staff_room@cinema.vn", "0905100002", "048100000002",
                Role.NHAN_VIEN, cinemaA));
        customerToken = token(user("khach_room", "khach_room@cinema.vn", "0905100003", "048100000003",
                Role.KHACH_HANG, null));
    }

    // ---------- 6.12.1 danh sách ----------

    @Test
    void list_returnsActiveRoomsWithCodeCinemaAndSeatCount() throws Exception {
        Long room = insertRoom(cinemaA, "Phòng 1", 2, 3, 1);
        insertRoom(cinemaA, "Phòng đã xóa", 2, 3, 2);
        insertRoom(inactiveCinema, "Phòng rạp ngưng", 2, 3, 1);

        mockMvc.perform(get(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].id", is(room.intValue())))
                .andExpect(jsonPath("$.data[0].maPhong", is(code(room))))
                .andExpect(jsonPath("$.data[0].tenPhong", is("Phòng 1")))
                .andExpect(jsonPath("$.data[0].rapId", is(cinemaA.intValue())))
                .andExpect(jsonPath("$.data[0].tenRap", is("Galaxy Landmark 81")))
                .andExpect(jsonPath("$.data[0].soHang", is(2)))
                .andExpect(jsonPath("$.data[0].soCot", is(3)))
                .andExpect(jsonPath("$.data[0].tongSoGhe", is(6)));
    }

    @Test
    void list_filtersByCinema() throws Exception {
        insertRoom(cinemaA, "Phòng A1", 1, 2, 1);
        insertRoom(cinemaB, "Phòng B1", 1, 2, 1);

        mockMvc.perform(get(ROOMS).param("rapId", cinemaB.toString())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].tenPhong", is("Phòng B1")));
    }

    @Test
    void list_keywordMatchesNameOrCodeIgnoringCaseAndEscapesWildcards() throws Exception {
        Long vip = insertRoom(cinemaA, "IMAX Đặc Biệt", 1, 2, 1);
        insertRoom(cinemaA, "Phòng 100%", 1, 2, 1);
        insertRoom(cinemaA, "Phòng thường", 1, 2, 1);

        search("imax").andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].id", is(vip.intValue())));
        search(code(vip).toLowerCase()).andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].id", is(vip.intValue())));
        search("  ĐẶC biệt ").andExpect(jsonPath("$.data", hasSize(1)));
        search("100%").andExpect(jsonPath("$.data", hasSize(1)));
        search("%").andExpect(jsonPath("$.data", hasSize(1)));
        search("").andExpect(jsonPath("$.data", hasSize(3)));
    }

    @Test
    void list_keywordLongerThan28Characters_isRejectedButExactly28IsAccepted() throws Exception {
        search("a".repeat(28)).andExpect(status().isOk());
        search("a".repeat(29)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.keyword").exists());
    }

    // ---------- 6.12.2 chi tiết ghế ----------

    @Test
    void seats_getReturnsRoomInfoAndSeatsOrderedByRowThenColumn() throws Exception {
        Long room = insertRoom(cinemaA, "Phòng 1", 2, 3, 1);

        mockMvc.perform(get(ROOMS + "/" + room + "/seats").header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id", is(room.intValue())))
                .andExpect(jsonPath("$.data.maPhong", is(code(room))))
                .andExpect(jsonPath("$.data.tenPhong", is("Phòng 1")))
                .andExpect(jsonPath("$.data.soHang", is(2)))
                .andExpect(jsonPath("$.data.soCot", is(3)))
                .andExpect(jsonPath("$.data.seats", hasSize(6)))
                .andExpect(jsonPath("$.data.seats[0].tenHang", is("A")))
                .andExpect(jsonPath("$.data.seats[0].soGhe", is(1)))
                .andExpect(jsonPath("$.data.seats[0].viTriCot", is(1)))
                .andExpect(jsonPath("$.data.seats[0].loaiGhe", is("THUONG")))
                .andExpect(jsonPath("$.data.seats[2].soGhe", is(3)))
                .andExpect(jsonPath("$.data.seats[3].tenHang", is("B")));
    }

    @Test
    void seats_getUnknownOrDeletedRoom_returns404() throws Exception {
        Long deleted = insertRoom(cinemaA, "Phòng xóa", 1, 1, 2);
        Long inactiveRoom = insertRoom(inactiveCinema, "Phòng rạp ngưng", 1, 1, 1);

        mockMvc.perform(get(ROOMS + "/999999/seats").header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode", is("ROOM_NOT_FOUND")));
        mockMvc.perform(get(ROOMS + "/" + deleted + "/seats").header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get(ROOMS + "/" + inactiveRoom + "/seats").header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isNotFound());
    }

    @Test
    void seats_putUpdatesOnlySelectedSeatsAndReturnsRefreshedRoom() throws Exception {
        Long room = insertRoom(cinemaA, "Phòng 1", 1, 4, 1);
        List<Long> ids = seatIds(room);

        putSeats(room, adminToken, seatsBody(Map.of(ids.get(0), "VIP", ids.get(1), "VIP", ids.get(2), "THUONG")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.seats[0].loaiGhe", is("VIP")))
                .andExpect(jsonPath("$.data.seats[1].loaiGhe", is("VIP")))
                .andExpect(jsonPath("$.data.seats[2].loaiGhe", is("THUONG")))
                .andExpect(jsonPath("$.data.seats[3].loaiGhe", is("THUONG")));

        assertThat(jdbc.queryForList("SELECT loai_ghe FROM ghe WHERE phong_chieu_id = ? ORDER BY vi_tri_cot",
                String.class, room)).containsExactly("VIP", "VIP", "THUONG", "THUONG");

        putSeats(room, adminToken, seatsBody(Map.of(ids.get(0), "THUONG")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.seats[0].loaiGhe", is("THUONG")))
                .andExpect(jsonPath("$.data.seats[1].loaiGhe", is("VIP")));
    }

    @Test
    void seats_putRejectsEmptyDuplicateInvalidTypeAndSeatsOfAnotherRoomWithoutPartialUpdate() throws Exception {
        Long room = insertRoom(cinemaA, "Phòng 1", 1, 2, 1);
        Long other = insertRoom(cinemaA, "Phòng 2", 1, 2, 1);
        List<Long> ids = seatIds(room);
        Long foreign = seatIds(other).get(0);

        putSeats(room, adminToken, "{\"seats\":[]}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.seats").exists());
        putSeats(room, adminToken, "{\"seats\":[null]}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors").exists());
        putSeats(room, adminToken, "{\"seats\":[{\"id\":" + ids.get(0) + ",\"loaiGhe\":\"VIP\"},"
                + "{\"id\":" + ids.get(0) + ",\"loaiGhe\":\"THUONG\"}]}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors.seats").exists());
        putSeats(room, adminToken, "{\"seats\":[{\"id\":" + ids.get(0) + ",\"loaiGhe\":\"DOI\"}]}")
                .andExpect(status().isBadRequest());
        putSeats(room, adminToken, seatsBody(Map.of(ids.get(0), "VIP", foreign, "VIP")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.seats").exists());
        putSeats(999999L, adminToken, seatsBody(Map.of(ids.get(0), "VIP")))
                .andExpect(status().isNotFound());

        assertThat(jdbc.queryForList("SELECT loai_ghe FROM ghe WHERE phong_chieu_id IN (?, ?)",
                String.class, room, other)).containsOnly("THUONG");
    }

    @Test
    void seats_putDoesNotModifyLockedPriceInGheSuatChieu() throws Exception {
        Long room = insertRoom(cinemaA, "Phòng giá chốt", 1, 2, 1);
        Long seatId = seatIds(room).get(0);

        jdbc.update("INSERT INTO phim (ten_phim, thoi_luong, nhan_tuoi, ngay_khoi_chieu, ngay_ket_thuc, "
                + "dao_dien, dien_vien, hang_san_xuat, trailer_url, poster_url, noi_dung) "
                + "VALUES ('Phim test', 120, 'P', '2026-12-01', '2026-12-31', 'Đạo diễn', 'Diễn viên', "
                + "'Hãng', '', '', 'Nội dung')");
        Long movieId = jdbc.queryForObject("SELECT id FROM phim WHERE ten_phim = 'Phim test'", Long.class);
        jdbc.update("INSERT INTO suat_chieu (phim_id, phong_chieu_id, bat_dau, ket_thuc, trang_thai) "
                + "VALUES (?, ?, '2026-12-23 19:00:00', '2026-12-23 21:15:00', 1)", movieId, room);
        Long showtimeId = jdbc.queryForObject(
                "SELECT id FROM suat_chieu WHERE phong_chieu_id = ?", Long.class, room);
        jdbc.update("INSERT INTO ghe_suat_chieu (suat_chieu_id, ghe_id, gia, trang_thai_ghe) "
                + "VALUES (?, ?, 50000, 'DA_THANH_TOAN')", showtimeId, seatId);

        putSeats(room, adminToken, seatsBody(Map.of(seatId, "VIP")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.seats[0].loaiGhe", is("VIP")));

        assertThat(jdbc.queryForObject("SELECT loai_ghe FROM ghe WHERE id = ?", String.class, seatId))
                .isEqualTo("VIP");
        assertThat(jdbc.queryForObject("SELECT gia FROM ghe_suat_chieu WHERE suat_chieu_id = ? AND ghe_id = ?",
                Long.class, showtimeId, seatId)).isEqualTo(50000L);
    }

    // ---------- 6.12.3 thêm phòng ----------

    @Test
    void create_success_trimsNameGeneratesCodeAndAllRegularSeats() throws Exception {
        mockMvc.perform(post(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody(cinemaA, "  Phòng 9  ", 8, 12)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code", is(201)))
                .andExpect(jsonPath("$.message", is("Thêm phòng chiếu thành công")))
                .andExpect(jsonPath("$.data.tenPhong", is("Phòng 9")))
                .andExpect(jsonPath("$.data.rapId", is(cinemaA.intValue())))
                .andExpect(jsonPath("$.data.tenRap", is("Galaxy Landmark 81")))
                .andExpect(jsonPath("$.data.soHang", is(8)))
                .andExpect(jsonPath("$.data.soCot", is(12)))
                .andExpect(jsonPath("$.data.tongSoGhe", is(96)));

        Long id = jdbc.queryForObject("SELECT id FROM phong_chieu WHERE ten_phong = 'Phòng 9'", Long.class);
        assertThat(jdbc.queryForObject("SELECT ma_phong FROM phong_chieu WHERE id = ?", String.class, id))
                .isEqualTo(code(id));
        assertThat(jdbc.queryForObject("SELECT trang_thai FROM phong_chieu WHERE id = ?", Integer.class, id))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM ghe WHERE phong_chieu_id = ? AND loai_ghe = 'THUONG' "
                + "AND trang_thai = 1", Integer.class, id)).isEqualTo(96);
        assertThat(jdbc.queryForObject("SELECT COUNT(DISTINCT ten_hang) FROM ghe WHERE phong_chieu_id = ?",
                Integer.class, id)).isEqualTo(8);
        assertThat(jdbc.queryForObject("SELECT MIN(ten_hang) || MAX(ten_hang) FROM ghe WHERE phong_chieu_id = ?",
                String.class, id)).isEqualTo("AH");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM ghe WHERE phong_chieu_id = ? AND so_ghe = vi_tri_cot "
                + "AND so_ghe BETWEEN 1 AND 12", Integer.class, id)).isEqualTo(96);
    }

    @Test
    void create_acceptsBoundaryDimensions() throws Exception {
        mockMvc.perform(post(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON).content(createBody(cinemaA, "Nhỏ nhất", 1, 1)))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.tongSoGhe", is(1)));
        mockMvc.perform(post(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON).content(createBody(cinemaA, "Lớn nhất", 26, 50)))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.tongSoGhe", is(1300)));
        assertThat(jdbc.queryForObject("SELECT MAX(ten_hang) FROM ghe", String.class)).isEqualTo("Z");
        mockMvc.perform(post(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody(cinemaA, "x".repeat(50), 1, 1)))
                .andExpect(status().isCreated());
    }

    @Test
    void create_rejectsOutOfRangeAndMissingFieldsWithPerFieldErrors() throws Exception {
        createExpectFieldError(cinemaA, "Phòng", 0, 10, "soHang");
        createExpectFieldError(cinemaA, "Phòng", 27, 10, "soHang");
        createExpectFieldError(cinemaA, "Phòng", 5, 0, "soGheMoiHang");
        createExpectFieldError(cinemaA, "Phòng", 5, 51, "soGheMoiHang");
        createExpectFieldError(cinemaA, "   ", 5, 10, "tenPhong");
        createExpectFieldError(cinemaA, "x".repeat(51), 5, 10, "tenPhong");
        createExpectFieldError(null, "Phòng", 5, 10, "rapId");

        mockMvc.perform(post(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.rapId").exists())
                .andExpect(jsonPath("$.errors.tenPhong").exists())
                .andExpect(jsonPath("$.errors.soHang").exists())
                .andExpect(jsonPath("$.errors.soGheMoiHang").exists());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM phong_chieu", Integer.class)).isZero();
    }

    @Test
    void create_duplicateNameInSameCinemaIgnoringCaseIsConflictButOtherCinemaIsAllowed() throws Exception {
        insertRoom(cinemaA, "Phòng VIP", 1, 1, 1);

        mockMvc.perform(post(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON).content(createBody(cinemaA, " phòng vip ", 2, 2)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errors.tenPhong").exists());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM phong_chieu", Integer.class)).isEqualTo(1);

        mockMvc.perform(post(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON).content(createBody(cinemaB, "Phòng VIP", 2, 2)))
                .andExpect(status().isCreated());
    }

    @Test
    void create_rejectsUnknownAndInactiveCinema() throws Exception {
        mockMvc.perform(post(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON).content(createBody(999999L, "Phòng", 2, 2)))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.errors.rapId").exists());
        mockMvc.perform(post(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON).content(createBody(inactiveCinema, "Phòng", 2, 2)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors.rapId").exists());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM phong_chieu", Integer.class)).isZero();
    }

    // ---------- phân quyền ----------

    @Test
    void create_nonAdminGets403WithExactMessage_andNothingIsSaved() throws Exception {
        for (String token : List.of(staffToken, customerToken)) {
            mockMvc.perform(post(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(token))
                            .contentType(MediaType.APPLICATION_JSON).content(createBody(cinemaA, "Phòng", 2, 2)))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.message", is(NO_CREATE_PERMISSION)));
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM phong_chieu", Integer.class)).isZero();
    }

    @Test
    void otherEndpoints_nonAdminGetGeneric403_andAnonymousGets401() throws Exception {
        Long room = insertRoom(cinemaA, "Phòng 1", 1, 1, 1);
        for (String token : List.of(staffToken, customerToken)) {
            mockMvc.perform(get(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(token)))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.errorCode", is("FORBIDDEN")));
            mockMvc.perform(get(ROOMS + "/" + room + "/seats").header(HttpHeaders.AUTHORIZATION, bearer(token)))
                    .andExpect(status().isForbidden());
            putSeats(room, token, seatsBody(Map.of(seatIds(room).get(0), "VIP"))).andExpect(status().isForbidden());
        }
        mockMvc.perform(get(ROOMS)).andExpect(status().isUnauthorized());
        mockMvc.perform(post(ROOMS).contentType(MediaType.APPLICATION_JSON).content(createBody(cinemaA, "P", 1, 1)))
                .andExpect(status().isUnauthorized());
    }

    // ---------- helpers ----------

    private ResultActions search(String keyword) throws Exception {
        return mockMvc.perform(get(ROOMS).param("keyword", keyword)
                .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)));
    }

    private ResultActions putSeats(Long roomId, String token, String body) throws Exception {
        return mockMvc.perform(put(ROOMS + "/" + roomId + "/seats").header(HttpHeaders.AUTHORIZATION, bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private void createExpectFieldError(Long cinemaId, String name, int rows, int cols, String field)
            throws Exception {
        mockMvc.perform(post(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON).content(createBody(cinemaId, name, rows, cols)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors." + field).exists());
    }

    private String createBody(Long cinemaId, String name, int rows, int cols) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("rapId", cinemaId);
        body.put("tenPhong", name);
        body.put("soHang", rows);
        body.put("soGheMoiHang", cols);
        return objectMapper.writeValueAsString(body);
    }

    private String seatsBody(Map<Long, String> types) throws Exception {
        List<Map<String, Object>> items = types.entrySet().stream()
                .<Map<String, Object>>map(e -> Map.of("id", e.getKey(), "loaiGhe", e.getValue())).toList();
        return objectMapper.writeValueAsString(Map.of("seats", items));
    }

    private List<Long> seatIds(Long roomId) {
        return jdbc.queryForList("SELECT id FROM ghe WHERE phong_chieu_id = ? ORDER BY ten_hang, vi_tri_cot",
                Long.class, roomId);
    }

    private static String code(Long id) {
        return "PC%04d".formatted(id);
    }

    private static String bearer(String token) {
        return "Bearer " + token;
    }

    private Long insertCinema(String name, int status) {
        jdbc.update("INSERT INTO rap (ten_rap, thanh_pho, dia_chi, so_dien_thoai, gio_mo_cua, gio_dong_cua, "
                + "hinh_anh_url, trang_thai) VALUES (?, 'Đà Nẵng', '1 Test', '0236000000', '08:00:00', "
                + "'23:00:00', 'https://example.test/r.jpg', ?)", name, status);
        return jdbc.queryForObject("SELECT id FROM rap WHERE ten_rap = ?", Long.class, name);
    }

    private Long insertRoom(Long cinemaId, String name, int rows, int cols, int status) {
        jdbc.update("INSERT INTO phong_chieu (rap_id, ten_phong, so_hang, so_cot, trang_thai) VALUES (?, ?, ?, ?, ?)",
                cinemaId, name, rows, cols, status);
        Long id = jdbc.queryForObject("SELECT id FROM phong_chieu WHERE rap_id = ? AND ten_phong = ?",
                Long.class, cinemaId, name);
        jdbc.update("UPDATE phong_chieu SET ma_phong = ? WHERE id = ?", code(id), id);
        for (int r = 0; r < rows; r++) {
            for (int c = 1; c <= cols; c++) {
                jdbc.update("INSERT INTO ghe (phong_chieu_id, ten_hang, so_ghe, vi_tri_cot, loai_ghe, trang_thai) "
                        + "VALUES (?, ?, ?, ?, 'THUONG', 1)", id, String.valueOf((char) ('A' + r)), c, c);
            }
        }
        return id;
    }

    private User user(String username, String email, String phone, String citizenId, Role role, Long cinemaId) {
        User user = new User();
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode("Secret@123"));
        user.setFullName("Nguyen Van A");
        user.setEmail(email);
        user.setPhoneNumber(phone);
        user.setDateOfBirth(LocalDate.of(2000, 1, 15));
        user.setGender("MALE");
        user.setCitizenId(citizenId);
        user.setRole(role);
        user.setCinemaId(cinemaId);
        user.setStatus(RecordStatus.ACTIVE.getCode());
        return userRepository.save(user);
    }

    private String token(User user) {
        return jwtTokenProvider.generateAccessToken(user);
    }
}
