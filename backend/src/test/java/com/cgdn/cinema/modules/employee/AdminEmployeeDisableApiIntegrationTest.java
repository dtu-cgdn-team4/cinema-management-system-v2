package com.cgdn.cinema.modules.employee;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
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
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:employee_disable_api_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration",
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.jpa.open-in-view=false",
        "spring.jpa.show-sql=false",
        "spring.rabbitmq.listener.simple.auto-startup=false",
        "app.jwt.secret=test-only-signing-key-with-at-least-256-bits"
})
@AutoConfigureMockMvc
@Transactional
class AdminEmployeeDisableApiIntegrationTest {

    @MockitoBean
    private FirebaseAuth firebaseAuth;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    private User admin;
    private String adminToken;
    private Long cinemaId;

    @BeforeEach
    void setUp() {
        jdbcTemplate.update("""
                INSERT INTO rap (ten_rap, thanh_pho, dia_chi, so_dien_thoai,
                                 gio_mo_cua, gio_dong_cua, hinh_anh_url, trang_thai)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, "Disable Test Cinema", "Da Nang", "1 Test Street", "02360000001",
                LocalTime.of(8, 0), LocalTime.of(23, 0), "https://example.test/cinema.jpg", 1);
        cinemaId = jdbcTemplate.queryForObject(
                "SELECT id FROM rap WHERE ten_rap = ?", Long.class, "Disable Test Cinema");

        admin = userRepository.save(createUser(
                "disable_test_admin", "disable.admin@example.test", "0901000001",
                "048099000001", Role.ADMIN, null));
        adminToken = jwtTokenProvider.generateAccessToken(admin);
    }

    @Test
    void disableEmployee_revokesRefreshTokenAndRejectsExistingSessions() throws Exception {
        User staff = userRepository.save(createUser(
                "disable_test_staff", "disable.staff@example.test", "0901000002",
                "048099000002", Role.NHAN_VIEN, cinemaId));
        String oldAccessToken = jwtTokenProvider.generateAccessToken(staff);
        jdbcTemplate.update("""
                INSERT INTO auth_refresh_token (user_id, token_hash, expires_at, remember_me)
                VALUES (?, ?, ?, ?)
                """, staff.getId(), "a".repeat(64), LocalDateTime.now().plusDays(1), true);

        mockMvc.perform(post("/api/admin/employees/{id}/disable", staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(staff.getId()))
                .andExpect(jsonPath("$.data.trangThaiTaiKhoan.trangThai").value(2))
                .andExpect(jsonPath("$.data.trangThaiTaiKhoan.nhan").value("Vô hiệu hóa"))
                .andExpect(jsonPath("$.data.phienDaThuHoi").value(true));

        User reloaded = userRepository.findById(staff.getId()).orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo(RecordStatus.DELETED.getCode());
        assertThat(reloaded.getRole()).isEqualTo(Role.NHAN_VIEN);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT revoked_at IS NOT NULL FROM auth_refresh_token WHERE user_id = ?",
                Boolean.class, staff.getId())).isTrue();

        mockMvc.perform(get("/api/admin/employees")
                        .param("tab", "DISABLED")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.page.content[0].id").value(staff.getId()));

        mockMvc.perform(get("/api/v1/staff/anything")
                        .header(HttpHeaders.AUTHORIZATION, bearer(oldAccessToken)))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", staff.getUsername(), "password", "Secret@123"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("ACCOUNT_DISABLED"));
    }

    @Test
    void disableEmployee_requiresAdminRole() throws Exception {
        User staff = userRepository.save(createUser(
                "disable_auth_staff", "disable.auth.staff@example.test", "0901000003",
                "048099000003", Role.NHAN_VIEN, cinemaId));
        String staffToken = jwtTokenProvider.generateAccessToken(staff);

        mockMvc.perform(post("/api/admin/employees/{id}/disable", staff.getId()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/admin/employees/{id}/disable", staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(staffToken)))
                .andExpect(status().isForbidden());

        assertThat(userRepository.findById(staff.getId()).orElseThrow().getStatus())
                .isEqualTo(RecordStatus.ACTIVE.getCode());
    }

    @Test
    void disableEmployee_returnsConflictForRepeatedRequestAndNotFoundForUnknownId() throws Exception {
        User staff = userRepository.save(createUser(
                "disable_conflict_staff", "disable.conflict.staff@example.test", "0901000004",
                "048099000004", Role.NHAN_VIEN, cinemaId));

        mockMvc.perform(post("/api/admin/employees/{id}/disable", staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/admin/employees/{id}/disable", staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/admin/employees/{id}/disable", 9_999_999L)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("EMPLOYEE_NOT_FOUND"));

        mockMvc.perform(post("/api/admin/employees/{id}/disable", "not-a-number")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isBadRequest());
    }

    private User createUser(
            String username, String email, String phone, String citizenId, Role role, Long userCinemaId) {
        User user = new User();
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode("Secret@123"));
        user.setFullName("Disable Test User");
        user.setEmail(email);
        user.setPhoneNumber(phone);
        user.setDateOfBirth(LocalDate.of(2000, 1, 15));
        user.setGender("MALE");
        user.setCitizenId(citizenId);
        user.setRole(role);
        user.setCinemaId(userCinemaId);
        user.setStatus(RecordStatus.ACTIVE.getCode());
        return user;
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
