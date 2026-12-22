package com.cgdn.cinema.modules.room;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.infrastructure.storage.AvatarStorageService;
import com.cgdn.cinema.infrastructure.storage.PosterStorageService;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import com.cgdn.cinema.security.JwtTokenProvider;
import com.google.firebase.auth.FirebaseAuth;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDate;
import java.util.List;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** API admin danh sách phòng chiếu (SRS 6.12.1) chạy trên H2 với schema Flyway thật, kể cả V10. */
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

    @MockitoBean
    private FirebaseAuth firebaseAuth;
    @MockitoBean
    private AvatarStorageService avatarStorageService;
    @MockitoBean
    private PosterStorageService posterStorageService;

    @Autowired
    private MockMvc mockMvc;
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

    @Test
    void list_nonAdminGets403_andAnonymousGets401() throws Exception {
        for (String token : List.of(staffToken, customerToken)) {
            mockMvc.perform(get(ROOMS).header(HttpHeaders.AUTHORIZATION, bearer(token)))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.errorCode", is("FORBIDDEN")));
        }
        mockMvc.perform(get(ROOMS)).andExpect(status().isUnauthorized());
    }

    private ResultActions search(String keyword) throws Exception {
        return mockMvc.perform(get(ROOMS).param("keyword", keyword)
                .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)));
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
