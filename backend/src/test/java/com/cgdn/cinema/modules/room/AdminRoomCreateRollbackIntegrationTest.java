package com.cgdn.cinema.modules.room;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.infrastructure.storage.AvatarStorageService;
import com.cgdn.cinema.infrastructure.storage.PosterStorageService;
import com.cgdn.cinema.modules.room.repository.SeatRepository;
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
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Tách riêng vì phải thay SeatRepository bằng mock để ép lỗi khi lưu ghế; kiểm tra phòng đã lưu
 * trước đó bị rollback cùng transaction (SRS 6.12.3).
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:admin_room_rollback_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;"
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
class AdminRoomCreateRollbackIntegrationTest {

    @MockitoBean
    private FirebaseAuth firebaseAuth;
    @MockitoBean
    private AvatarStorageService avatarStorageService;
    @MockitoBean
    private PosterStorageService posterStorageService;
    @MockitoBean
    private SeatRepository seatRepository;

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

    private Long cinemaId;
    private String adminToken;

    @BeforeEach
    void setUp() {
        jdbc.update("DELETE FROM phong_chieu");
        jdbc.update("DELETE FROM auth_refresh_token");
        userRepository.deleteAll();
        jdbc.update("DELETE FROM rap");
        jdbc.update("INSERT INTO rap (ten_rap, thanh_pho, dia_chi, so_dien_thoai, gio_mo_cua, gio_dong_cua, "
                + "hinh_anh_url, trang_thai) VALUES ('Galaxy Rollback', 'Đà Nẵng', '1 Test', '0236000000', "
                + "'08:00:00', '23:00:00', 'https://example.test/r.jpg', 1)");
        cinemaId = jdbc.queryForObject("SELECT id FROM rap WHERE ten_rap = 'Galaxy Rollback'", Long.class);

        User admin = new User();
        admin.setUsername("admin_rollback");
        admin.setPassword(passwordEncoder.encode("Secret@123"));
        admin.setFullName("Admin");
        admin.setEmail("admin_rollback@cinema.vn");
        admin.setPhoneNumber("0905200001");
        admin.setDateOfBirth(LocalDate.of(1990, 1, 1));
        admin.setGender("MALE");
        admin.setCitizenId("048200000001");
        admin.setRole(Role.ADMIN);
        admin.setStatus(RecordStatus.ACTIVE.getCode());
        adminToken = jwtTokenProvider.generateAccessToken(userRepository.save(admin));
    }

    @Test
    void seatSaveFailure_rollsBackRoomAndReturnsGenericCreateError() throws Exception {
        when(seatRepository.saveAllAndFlush(anyList())).thenThrow(new IllegalStateException("boom"));

        mockMvc.perform(post("/api/v1/admin/rooms").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rapId\":" + cinemaId + ",\"tenPhong\":\"Phòng lỗi\",\"soHang\":3,"
                                + "\"soGheMoiHang\":4}"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message", is("Không thể tạo phòng chiếu. Vui lòng thử lại.")));

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM phong_chieu", Integer.class)).isZero();
    }

    @Test
    void incompleteSeatSet_rollsBackRoom() throws Exception {
        when(seatRepository.saveAllAndFlush(anyList())).thenReturn(List.of());

        mockMvc.perform(post("/api/v1/admin/rooms").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rapId\":" + cinemaId + ",\"tenPhong\":\"Phòng thiếu\",\"soHang\":3,"
                                + "\"soGheMoiHang\":4}"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message", is("Không thể tạo phòng chiếu. Vui lòng thử lại.")));

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM phong_chieu", Integer.class)).isZero();
    }
}
