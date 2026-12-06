package com.cgdn.cinema.modules.user;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.infrastructure.storage.AvatarStorageService;
import com.cgdn.cinema.infrastructure.storage.AvatarUploadResult;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import com.cgdn.cinema.security.GoogleTokenVerifier;
import com.cgdn.cinema.security.GoogleUserClaims;
import com.cgdn.cinema.security.JwtTokenProvider;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.firebase.auth.FirebaseAuth;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:admin_employee_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1",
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
class AdminEmployeeControllerIntegrationTest {

    private static final byte[] VALID_JPEG = new byte[]{
            (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0x00, 0x10, 0x4A, 0x46
    };
    private static final byte[] VALID_WEBP = "RIFF\u0024\u0000\u0000\u0000WEBPVP8 ".getBytes(StandardCharsets.US_ASCII);

    @MockitoBean
    private FirebaseAuth firebaseAuth;

    @MockitoBean
    private AvatarStorageService avatarStorageService;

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
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private StubGoogleVerifier stubGoogleVerifier;

    private Long activeCinema1Id;
    private Long activeCinema2Id;
    private Long inactiveCinemaId;
    private User adminUser;
    private String adminToken;
    private final AtomicInteger uploadCounter = new AtomicInteger();

    static class StubGoogleVerifier implements GoogleTokenVerifier {

        private final Map<String, GoogleUserClaims> tokens = new HashMap<>();

        void resetTokens() {
            tokens.clear();
        }

        void register(String idToken, GoogleUserClaims claims) {
            tokens.put(idToken, claims);
        }

        @Override
        public GoogleUserClaims verifyIdToken(String idToken) {
            GoogleUserClaims claims = tokens.get(idToken);
            if (claims == null) {
                throw new BusinessException(ErrorCode.INVALID_GOOGLE_TOKEN);
            }
            return claims;
        }

        @Override
        public GoogleUserClaims exchangeAuthorizationCode(String code) {
            throw new BusinessException(ErrorCode.INVALID_GOOGLE_TOKEN);
        }

        @Override
        public String buildAuthorizationUrl(String state) {
            return "https://accounts.google.com/o/oauth2/v2/auth?state=" + state;
        }
    }

    @TestConfiguration
    static class TestConfig {

        @Bean
        @Primary
        StubGoogleVerifier stubGoogleVerifier() {
            return new StubGoogleVerifier();
        }
    }

    @BeforeEach
    void setUp() {
        stubGoogleVerifier.resetTokens();
        reset(avatarStorageService);
        uploadCounter.set(0);
        when(avatarStorageService.uploadEmployeeAvatar(any(), anyString())).thenAnswer(inv -> {
            int seq = uploadCounter.incrementAndGet();
            return new AvatarUploadResult(
                    "https://res.cloudinary.com/demo/image/upload/v1/cinema/employees/avatars/emp_" + seq + ".jpg",
                    "cinema/employees/avatars/emp_" + seq);
        });
        doNothing().when(avatarStorageService).deleteAvatarQuietly(anyString());

        jdbcTemplate.update("DELETE FROM thanh_toan");
        jdbcTemplate.update("DELETE FROM ghe_suat_chieu");
        jdbcTemplate.update("DELETE FROM dat_ve");
        jdbcTemplate.update("DELETE FROM suat_chieu");
        jdbcTemplate.update("DELETE FROM ghe");
        jdbcTemplate.update("DELETE FROM phong_chieu");
        jdbcTemplate.update("DELETE FROM phim_the_loai");
        jdbcTemplate.update("DELETE FROM phim");
        jdbcTemplate.update("DELETE FROM the_loai");
        jdbcTemplate.update("DELETE FROM auth_refresh_token");
        userRepository.deleteAll();
        jdbcTemplate.update("DELETE FROM rap");

        jdbcTemplate.update(
                "INSERT INTO rap (ten_rap, thanh_pho, dia_chi, so_dien_thoai, gio_mo_cua, gio_dong_cua, hinh_anh_url, trang_thai) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                "Galaxy Landmark 81", "TP. Hồ Chí Minh", "720A Điện Biên Phủ", "02873002222",
                "08:00:00", "23:30:00", "https://example.test/rap1.jpg", 1);
        jdbcTemplate.update(
                "INSERT INTO rap (ten_rap, thanh_pho, dia_chi, so_dien_thoai, gio_mo_cua, gio_dong_cua, hinh_anh_url, trang_thai) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                "Galaxy Đà Nẵng Center", "Đà Nẵng", "910A Ngô Quyền", "02363996688",
                "08:30:00", "23:00:00", "https://example.test/rap2.jpg", 1);
        jdbcTemplate.update(
                "INSERT INTO rap (ten_rap, thanh_pho, dia_chi, so_dien_thoai, gio_mo_cua, gio_dong_cua, hinh_anh_url, trang_thai) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                "Galaxy Tạm Ngưng", "Huế", "10 Lê Lợi", "02343888999",
                "08:30:00", "23:00:00", "https://example.test/rap3.jpg", 2);

        activeCinema1Id = jdbcTemplate.queryForObject(
                "SELECT id FROM rap WHERE ten_rap = ?", Long.class, "Galaxy Landmark 81");
        activeCinema2Id = jdbcTemplate.queryForObject(
                "SELECT id FROM rap WHERE ten_rap = ?", Long.class, "Galaxy Đà Nẵng Center");
        inactiveCinemaId = jdbcTemplate.queryForObject(
                "SELECT id FROM rap WHERE ten_rap = ?", Long.class, "Galaxy Tạm Ngưng");

        adminUser = createUser(
                "admin_main", "admin@cinema.vn", "0905000001", "048099000001",
                Role.ADMIN, null, RecordStatus.ACTIVE.getCode());
        adminUser = userRepository.save(adminUser);
        adminToken = jwtTokenProvider.generateAccessToken(adminUser);
    }

    @Test
    void lookupCustomer_findsExactIdentifierMasksPersonalDataAndReportsEligibility() throws Exception {
        User customer = createUser(
                "khach_lookup", "lookup@example.vn", "0905123456", "048099123456",
                Role.KHACH_HANG, null, RecordStatus.ACTIVE.getCode());
        customer.setGoogleId("google-lookup-123");
        customer = userRepository.save(customer);

        for (String identifier : new String[]{"khach_lookup", "LOOKUP@EXAMPLE.VN", "+84905123456", "0905123456"}) {
            mockMvc.perform(post("/api/v1/admin/employees/customers/lookup")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("identifier", identifier))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.customerId").value(customer.getId()))
                    .andExpect(jsonPath("$.data.username").value("khach_lookup"))
                    .andExpect(jsonPath("$.data.role").value("KHACH_HANG"))
                    .andExpect(jsonPath("$.data.eligible").value(true))
                    .andExpect(jsonPath("$.data.googleLinked").value(true))
                    .andExpect(jsonPath("$.data.maskedEmail").value("l*****@example.vn"))
                    .andExpect(jsonPath("$.data.maskedPhoneNumber").value("090***3456"))
                    .andExpect(jsonPath("$.data.maskedCitizenId").value("********3456"))
                    .andExpect(jsonPath("$.data.email").doesNotExist())
                    .andExpect(jsonPath("$.data.phoneNumber").doesNotExist())
                    .andExpect(jsonPath("$.data.citizenId").doesNotExist());
        }

        mockMvc.perform(post("/api/v1/admin/employees/customers/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"identifier\":\"missing@example.vn\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("USER_NOT_FOUND"));

        mockMvc.perform(post("/api/v1/admin/employees/customers/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"identifier\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.identifier").exists());

        mockMvc.perform(post("/api/v1/admin/employees/customers/lookup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"identifier\":\"khach_lookup\"}"))
                .andExpect(status().isUnauthorized());

        User staffCaller = userRepository.save(createUser(
                "staff_caller", "staff.caller@example.vn", "0905888999", "048099888999",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode()));
        mockMvc.perform(post("/api/v1/admin/employees/customers/lookup")
                        .header(HttpHeaders.AUTHORIZATION,
                                "Bearer " + jwtTokenProvider.generateAccessToken(staffCaller))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"identifier\":\"khach_lookup\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void lookupCustomer_reportsIneligibleAccountsAndRejectsAmbiguousNumericIdentifier() throws Exception {
        User staff = userRepository.save(createUser(
                "staff_lookup", "staff.lookup@example.vn", "0905333444", "048099333444",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode()));
        User disabled = userRepository.save(createUser(
                "disabled_lookup", "disabled.lookup@example.vn", "0905444555", "048099444555",
                Role.KHACH_HANG, null, 2));

        mockMvc.perform(post("/api/v1/admin/employees/customers/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"identifier\":\"staff_lookup\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.customerId").value(staff.getId()))
                .andExpect(jsonPath("$.data.eligible").value(false))
                .andExpect(jsonPath("$.data.ineligibleReason").value("EMPLOYEE_ALREADY_EXISTS"));

        mockMvc.perform(post("/api/v1/admin/employees/customers/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"identifier\":\"disabled_lookup\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.customerId").value(disabled.getId()))
                .andExpect(jsonPath("$.data.eligible").value(false))
                .andExpect(jsonPath("$.data.ineligibleReason").value("ACCOUNT_DISABLED"));

        userRepository.save(createUser(
                "0905666777", "numeric.username@example.vn", "0905111000", "048099111000",
                Role.KHACH_HANG, null, RecordStatus.ACTIVE.getCode()));
        userRepository.save(createUser(
                "other_customer", "other.customer@example.vn", "0905666777", "048099666777",
                Role.KHACH_HANG, null, RecordStatus.ACTIVE.getCode()));

        mockMvc.perform(post("/api/v1/admin/employees/customers/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"identifier\":\"0905666777\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.identifier").exists());
    }

    @Test
    void createEmployee_succeedsHashesPasswordWithBcryptAndRecordsAuditWithoutSensitiveData() throws Exception {
        MockMultipartFile avatar = new MockMultipartFile("avatar", "staff.jpg", "image/jpeg", VALID_JPEG);

        MvcResult result = mockMvc.perform(multipart("/api/v1/admin/employees")
                        .file(avatar)
                        .param("username", "nhanvien_01")
                        .param("password", "StaffPass@1")
                        .param("fullName", "Trần Nhân Viên")
                        .param("email", "NhanVien01@Cinema.VN")
                        .param("phoneNumber", "+84905111222")
                        .param("dateOfBirth", "1999-05-20")
                        .param("gender", "Nam")
                        .param("citizenId", "048099111222")
                        .param("address", "Hải Châu, Đà Nẵng")
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(201))
                .andExpect(jsonPath("$.data.username").value("nhanvien_01"))
                .andExpect(jsonPath("$.data.email").value("nhanvien01@cinema.vn"))
                .andExpect(jsonPath("$.data.phoneNumber").value("0905111222"))
                .andExpect(jsonPath("$.data.gender").value("MALE"))
                .andExpect(jsonPath("$.data.citizenId").value("048099111222"))
                .andExpect(jsonPath("$.data.role").value("NHAN_VIEN"))
                .andExpect(jsonPath("$.data.roleCode").value("STAFF"))
                .andExpect(jsonPath("$.data.cinemaId").value(activeCinema1Id))
                .andExpect(jsonPath("$.data.avatarSource").value("UPLOAD"))
                .andExpect(jsonPath("$.data.password").doesNotExist())
                .andReturn();

        String rawResponse = result.getResponse().getContentAsString();
        assertThat(rawResponse).doesNotContain("StaffPass@1");

        User created = userRepository.findByUsername("nhanvien_01").orElseThrow();
        assertThat(created.getRole()).isEqualTo(Role.NHAN_VIEN);
        assertThat(created.getCinemaId()).isEqualTo(activeCinema1Id);
        assertThat(created.getPhoneNumber()).isEqualTo("0905111222");
        assertThat(created.getPassword()).isNotEqualTo("StaffPass@1");
        assertThat(passwordEncoder.matches("StaffPass@1", created.getPassword())).isTrue();
        assertThat(created.getAvatarUrl()).contains("cinema/employees/avatars/emp_1");
    }

    @Test
    void createEmployee_rejectsRoleInRequestAndRejectsInvalidOrSpoofedAvatar() throws Exception {
        MockMultipartFile validAvatar = new MockMultipartFile("avatar", "staff.jpg", "image/jpeg", VALID_JPEG);
        mockMvc.perform(multipart("/api/v1/admin/employees")
                        .file(validAvatar)
                        .param("username", "nhanvien_hack")
                        .param("password", "StaffPass@1")
                        .param("fullName", "Nhân Viên")
                        .param("email", "hack@cinema.vn")
                        .param("phoneNumber", "0905111223")
                        .param("dateOfBirth", "1999-05-20")
                        .param("gender", "MALE")
                        .param("citizenId", "048099111223")
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .param("role", "ADMIN")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));

        MockMultipartFile spoofed = new MockMultipartFile(
                "avatar", "fake.jpg", "image/jpeg", "plain-text-not-jpeg".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/v1/admin/employees")
                        .file(spoofed)
                        .param("username", "nhanvien_fakeimg")
                        .param("password", "StaffPass@1")
                        .param("fullName", "Nhân Viên")
                        .param("email", "fakeimg@cinema.vn")
                        .param("phoneNumber", "0905111224")
                        .param("dateOfBirth", "1999-05-20")
                        .param("gender", "MALE")
                        .param("citizenId", "048099111224")
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.avatar").exists());

        assertThat(userRepository.findByUsername("nhanvien_hack")).isEmpty();
        assertThat(userRepository.findByUsername("nhanvien_fakeimg")).isEmpty();
    }

    @Test
    void promoteCustomer_regularAndGoogleCustomers_preservesIdUsernameCredentialsGoogleIdPointsAndBookings()
            throws Exception {
        User regularCustomer = createUser(
                "khach_thuong", "khach.thuong@cinema.vn", "0914555666", null,
                Role.KHACH_HANG, null, RecordStatus.ACTIVE.getCode());
        regularCustomer.setLoyaltyPoints(320);
        regularCustomer = userRepository.save(regularCustomer);
        String originalPasswordHash = regularCustomer.getPassword();
        seedBookingForUser(regularCustomer.getId(), "GLX-TEST-001");

        User googleCustomer = new User();
        googleCustomer.setUsername("google_khach");
        googleCustomer.setPassword(null);
        googleCustomer.setFullName("Google Member");
        googleCustomer.setEmail("google.member@gmail.com");
        googleCustomer.setGoogleId("google-sub-777");
        googleCustomer.setAvatarUrl("https://lh3.googleusercontent.com/old-google-pic");
        googleCustomer.setRole(Role.KHACH_HANG);
        googleCustomer.setLoyaltyPoints(750);
        googleCustomer.setStatus(RecordStatus.ACTIVE.getCode());
        googleCustomer = userRepository.save(googleCustomer);
        seedBookingForUser(googleCustomer.getId(), "GLX-TEST-002");

        MockMultipartFile webpAvatar = new MockMultipartFile("avatar", "avatar.webp", "image/webp", VALID_WEBP);
        mockMvc.perform(multipart("/api/v1/admin/employees/promotions")
                        .file(webpAvatar)
                        .param("customerId", String.valueOf(regularCustomer.getId()))
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .param("citizenId", "048201000111")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(regularCustomer.getId()))
                .andExpect(jsonPath("$.data.username").value("khach_thuong"))
                .andExpect(jsonPath("$.data.role").value("NHAN_VIEN"))
                .andExpect(jsonPath("$.data.cinemaId").value(activeCinema1Id))
                .andExpect(jsonPath("$.data.loyaltyPoints").value(320));

        User promotedRegular = userRepository.findById(regularCustomer.getId()).orElseThrow();
        assertThat(promotedRegular.getRole()).isEqualTo(Role.NHAN_VIEN);
        assertThat(promotedRegular.getPassword()).isEqualTo(originalPasswordHash);
        assertThat(promotedRegular.getLoyaltyPoints()).isEqualTo(320);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM dat_ve WHERE nguoi_dung_id = ?", Integer.class, regularCustomer.getId()))
                .isEqualTo(1);

        MockMultipartFile jpgAvatar = new MockMultipartFile("avatar", "google_staff.jpg", "image/jpeg", VALID_JPEG);
        mockMvc.perform(multipart("/api/v1/admin/employees/promotions")
                        .file(jpgAvatar)
                        .param("customerId", String.valueOf(googleCustomer.getId()))
                        .param("cinemaId", String.valueOf(activeCinema2Id))
                        .param("phoneNumber", "+84988123456")
                        .param("dateOfBirth", "1998-04-10")
                        .param("gender", "Nữ")
                        .param("citizenId", "048201000222")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(googleCustomer.getId()))
                .andExpect(jsonPath("$.data.username").value("google_khach"))
                .andExpect(jsonPath("$.data.role").value("NHAN_VIEN"))
                .andExpect(jsonPath("$.data.phoneNumber").value("0988123456"))
                .andExpect(jsonPath("$.data.gender").value("FEMALE"))
                .andExpect(jsonPath("$.data.googleLinked").value(true))
                .andExpect(jsonPath("$.data.loyaltyPoints").value(750));

        User promotedGoogle = userRepository.findById(googleCustomer.getId()).orElseThrow();
        assertThat(promotedGoogle.getPassword()).isNull();
        assertThat(promotedGoogle.getGoogleId()).isEqualTo("google-sub-777");
        assertThat(promotedGoogle.getLoyaltyPoints()).isEqualTo(750);
        assertThat(promotedGoogle.getAvatarUrl()).contains("res.cloudinary.com");
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM dat_ve WHERE nguoi_dung_id = ?", Integer.class, googleCustomer.getId()))
                .isEqualTo(1);
    }

    @Test
    void promoteCustomer_missingCccdAvatarCinemaOrNineDigitCccd_keepsRoleKhachHang() throws Exception {
        User customerWith9Digit = createUser(
                "khach_9so", "khach9so@cinema.vn", "0905444555", "123456789",
                Role.KHACH_HANG, null, RecordStatus.ACTIVE.getCode());
        customerWith9Digit = userRepository.save(customerWith9Digit);

        // 1. Có CMND 9 số và không bổ sung CCCD 12 số -> lỗi citizenId, giữ nguyên KHACH_HANG
        MockMultipartFile validAvatar = new MockMultipartFile("avatar", "a.jpg", "image/jpeg", VALID_JPEG);
        mockMvc.perform(multipart("/api/v1/admin/employees/promotions")
                        .file(validAvatar)
                        .param("customerId", String.valueOf(customerWith9Digit.getId()))
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.citizenId").exists());
        assertThat(userRepository.findById(customerWith9Digit.getId()).orElseThrow().getRole())
                .isEqualTo(Role.KHACH_HANG);

        // 2. Bổ sung CCCD 12 số nhưng thiếu avatar -> lỗi avatar, giữ nguyên KHACH_HANG
        mockMvc.perform(multipart("/api/v1/admin/employees/promotions")
                        .param("customerId", String.valueOf(customerWith9Digit.getId()))
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .param("citizenId", "048201000333")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.avatar").exists());
        User afterMissingAvatar = userRepository.findById(customerWith9Digit.getId()).orElseThrow();
        assertThat(afterMissingAvatar.getRole()).isEqualTo(Role.KHACH_HANG);
        assertThat(afterMissingAvatar.getCitizenId()).isEqualTo("123456789");

        // 3. Rạp không hoạt động -> lỗi cinemaId, giữ nguyên KHACH_HANG
        mockMvc.perform(multipart("/api/v1/admin/employees/promotions")
                        .file(validAvatar)
                        .param("customerId", String.valueOf(customerWith9Digit.getId()))
                        .param("cinemaId", String.valueOf(inactiveCinemaId))
                        .param("citizenId", "048201000333")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("CINEMA_INACTIVE"))
                .andExpect(jsonPath("$.errors.cinemaId").exists());
        assertThat(userRepository.findById(customerWith9Digit.getId()).orElseThrow().getRole())
                .isEqualTo(Role.KHACH_HANG);

        // 4. Rạp không tồn tại -> 404, giữ nguyên KHACH_HANG
        mockMvc.perform(multipart("/api/v1/admin/employees/promotions")
                        .file(validAvatar)
                        .param("customerId", String.valueOf(customerWith9Digit.getId()))
                        .param("cinemaId", "999999")
                        .param("citizenId", "048201000333")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("CINEMA_NOT_FOUND"));
        assertThat(userRepository.findById(customerWith9Digit.getId()).orElseThrow().getRole())
                .isEqualTo(Role.KHACH_HANG);

        // 5. Nếu đã có avatar do hệ thống quản lý (UPLOAD) thì không buộc tải lại
        customerWith9Digit.setAvatarUrl("https://res.cloudinary.com/demo/image/upload/v1/cinema/employees/avatars/managed.jpg");
        userRepository.save(customerWith9Digit);

        mockMvc.perform(multipart("/api/v1/admin/employees/promotions")
                        .param("customerId", String.valueOf(customerWith9Digit.getId()))
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .param("citizenId", "048201000333")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.role").value("NHAN_VIEN"))
                .andExpect(jsonPath("$.data.avatarUrl")
                        .value("https://res.cloudinary.com/demo/image/upload/v1/cinema/employees/avatars/managed.jpg"));
    }

    @Test
    void promoteCustomer_rejectsAdminExistingStaffAndDisabledAccounts() throws Exception {
        User existingStaff = userRepository.save(createUser(
                "staff_existing", "staff.ex@cinema.vn", "0905666777", "048099666777",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode()));
        User disabledCustomer = userRepository.save(createUser(
                "khach_deleted", "khach.del@cinema.vn", "0905666888", "048099666888",
                Role.KHACH_HANG, null, RecordStatus.DELETED.getCode()));
        MockMultipartFile validAvatar = new MockMultipartFile("avatar", "a.jpg", "image/jpeg", VALID_JPEG);

        mockMvc.perform(multipart("/api/v1/admin/employees/promotions")
                        .file(validAvatar)
                        .param("customerId", String.valueOf(adminUser.getId()))
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("CANNOT_PROMOTE_ADMIN"));

        mockMvc.perform(multipart("/api/v1/admin/employees/promotions")
                        .file(validAvatar)
                        .param("customerId", String.valueOf(existingStaff.getId()))
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("EMPLOYEE_ALREADY_EXISTS"));

        mockMvc.perform(multipart("/api/v1/admin/employees/promotions")
                        .file(validAvatar)
                        .param("customerId", String.valueOf(disabledCustomer.getId()))
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("ACCOUNT_DISABLED"));

        User activeCustomer = userRepository.save(createUser(
                "khach_reject_param", "khach.rej@cinema.vn", "0905666999", "048099666999",
                Role.KHACH_HANG, null, RecordStatus.ACTIVE.getCode()));
        for (String forbiddenParam : new String[]{"username", "role", "password", "avatarUrl"}) {
            mockMvc.perform(multipart("/api/v1/admin/employees/promotions")
                            .file(validAvatar)
                            .param("customerId", String.valueOf(activeCustomer.getId()))
                            .param("cinemaId", String.valueOf(activeCinema1Id))
                            .param(forbiddenParam, "tamper")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));
        }
        assertThat(userRepository.findById(activeCustomer.getId()).orElseThrow().getRole())
                .isEqualTo(Role.KHACH_HANG);
    }

    @Test
    void createEmployee_duplicateFieldsAndConcurrentCreateHitDbConstraintCleanly() throws Exception {
        userRepository.save(createUser(
                "existing_user", "existing@cinema.vn", "0905777888", "048099777888",
                Role.KHACH_HANG, null, RecordStatus.ACTIVE.getCode()));
        MockMultipartFile validAvatar = new MockMultipartFile("avatar", "a.jpg", "image/jpeg", VALID_JPEG);

        // Trùng username
        mockMvc.perform(multipart("/api/v1/admin/employees")
                        .file(validAvatar)
                        .param("username", "existing_user")
                        .param("password", "StaffPass@1")
                        .param("fullName", "Test")
                        .param("email", "other1@cinema.vn")
                        .param("phoneNumber", "0905000111")
                        .param("dateOfBirth", "2000-01-01")
                        .param("gender", "MALE")
                        .param("citizenId", "048099000111")
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("USERNAME_EXISTS"))
                .andExpect(jsonPath("$.errors.username").exists());

        // Trùng email
        mockMvc.perform(multipart("/api/v1/admin/employees")
                        .file(validAvatar)
                        .param("username", "unique_u1")
                        .param("password", "StaffPass@1")
                        .param("fullName", "Test")
                        .param("email", "EXISTING@cinema.vn")
                        .param("phoneNumber", "0905000112")
                        .param("dateOfBirth", "2000-01-01")
                        .param("gender", "MALE")
                        .param("citizenId", "048099000112")
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("EMAIL_EXISTS"))
                .andExpect(jsonPath("$.errors.email").exists());

        // Trùng số điện thoại sau khi chuẩn hóa +84 -> 0
        mockMvc.perform(multipart("/api/v1/admin/employees")
                        .file(validAvatar)
                        .param("username", "unique_u2")
                        .param("password", "StaffPass@1")
                        .param("fullName", "Test")
                        .param("email", "other2@cinema.vn")
                        .param("phoneNumber", "+84905777888")
                        .param("dateOfBirth", "2000-01-01")
                        .param("gender", "MALE")
                        .param("citizenId", "048099000113")
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("PHONE_EXISTS"))
                .andExpect(jsonPath("$.errors.phoneNumber").exists());

        // Trùng CCCD
        mockMvc.perform(multipart("/api/v1/admin/employees")
                        .file(validAvatar)
                        .param("username", "unique_u3")
                        .param("password", "StaffPass@1")
                        .param("fullName", "Test")
                        .param("email", "other3@cinema.vn")
                        .param("phoneNumber", "0905000114")
                        .param("dateOfBirth", "2000-01-01")
                        .param("gender", "MALE")
                        .param("citizenId", "048099777888")
                        .param("cinemaId", String.valueOf(activeCinema1Id))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("CITIZEN_ID_EXISTS"))
                .andExpect(jsonPath("$.errors.citizenId").exists());

        // Tạo đồng thời cùng CCCD từ 2 thread
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<MvcResult>> futures = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            final int idx = i;
            futures.add(pool.submit(() -> {
                ready.countDown();
                start.await(5, TimeUnit.SECONDS);
                return mockMvc.perform(multipart("/api/v1/admin/employees")
                                .file(new MockMultipartFile("avatar", "c.jpg", "image/jpeg", VALID_JPEG))
                                .param("username", "concurrent_emp_" + idx)
                                .param("password", "StaffPass@1")
                                .param("fullName", "Concurrent " + idx)
                                .param("email", "concurrent" + idx + "@cinema.vn")
                                .param("phoneNumber", "090599900" + idx)
                                .param("dateOfBirth", "2000-01-01")
                                .param("gender", "MALE")
                                .param("citizenId", "048099999999")
                                .param("cinemaId", String.valueOf(activeCinema1Id))
                                .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                        .andReturn();
            }));
        }
        assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
        start.countDown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<MvcResult> f : futures) {
            statuses.add(f.get(15, TimeUnit.SECONDS).getResponse().getStatus());
        }
        pool.shutdown();

        assertThat(statuses).containsExactlyInAnyOrder(201, 409);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM nguoi_dung WHERE cccd = ?", Integer.class, "048099999999"))
                .isEqualTo(1);
        verify(avatarStorageService, times(1)).deleteAvatarQuietly(anyString());
    }

    @Test
    void staffCanUseCustomerEndpointsAndCannotCallAdminEndpoints() throws Exception {
        User staff = createUser(
                "staff_member", "staff.member@cinema.vn", "0905222333", "048099222333",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode());
        staff.setAvatarUrl("https://res.cloudinary.com/demo/staff.jpg");
        staff = userRepository.save(staff);
        seedBookingForUser(staff.getId(), "GLX-STAFF-01");
        String staffToken = jwtTokenProvider.generateAccessToken(staff);

        // Dùng được endpoint khách hàng
        mockMvc.perform(get("/api/v1/account/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("staff_member"));

        mockMvc.perform(get("/api/me/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tickets.content[0].bookingCode").value("GLX-STAFF-01"));

        mockMvc.perform(get("/api/me/bookings/GLX-STAFF-01")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookingCode").value("GLX-STAFF-01"));

        // Không dùng được endpoint ADMIN
        mockMvc.perform(get("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cinemaId\":" + activeCinema2Id + "}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        mockMvc.perform(get("/api/admin/movies")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));
    }

    @Test
    void googleLogin_promotedEmployeeKeepsPrimaryAvatarAndBlocksUnlinkedEmailAutoLink() throws Exception {
        User googleStaff = new User();
        googleStaff.setUsername("staff_google");
        googleStaff.setPassword(null);
        googleStaff.setFullName("Google Staff");
        googleStaff.setEmail("google.staff@gmail.com");
        googleStaff.setPhoneNumber("0905333444");
        googleStaff.setDateOfBirth(LocalDate.of(1997, 7, 7));
        googleStaff.setGender("MALE");
        googleStaff.setCitizenId("048099333444");
        googleStaff.setAvatarUrl("https://res.cloudinary.com/demo/image/upload/v1/cinema/employees/avatars/staff-primary.jpg");
        googleStaff.setGoogleId("google-staff-sub");
        googleStaff.setRole(Role.NHAN_VIEN);
        googleStaff.setCinemaId(activeCinema1Id);
        googleStaff.setStatus(RecordStatus.ACTIVE.getCode());
        userRepository.save(googleStaff);

        stubGoogleVerifier.register("staff-google-token", new GoogleUserClaims(
                "google-staff-sub",
                "google.staff@gmail.com",
                "Google Staff",
                "https://lh3.googleusercontent.com/changed-avatar.png"));

        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("idToken", "staff-google-token"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.avatarUrl")
                        .value("https://res.cloudinary.com/demo/image/upload/v1/cinema/employees/avatars/staff-primary.jpg"))
                .andExpect(jsonPath("$.data.user.role").value("NHAN_VIEN"));

        User reloaded = userRepository.findByUsername("staff_google").orElseThrow();
        assertThat(reloaded.getAvatarUrl())
                .isEqualTo("https://res.cloudinary.com/demo/image/upload/v1/cinema/employees/avatars/staff-primary.jpg");

        // Nhân viên chưa liên kết Google (google_id = null) không được tự động liên kết chỉ vì trùng email
        User unlinkedStaff = createUser(
                "staff_unlinked", "staff.unlinked@gmail.com", "0905333555", "048099333555",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode());
        unlinkedStaff.setAvatarUrl("https://res.cloudinary.com/demo/unlinked.jpg");
        userRepository.save(unlinkedStaff);

        stubGoogleVerifier.register("unlinked-staff-token", new GoogleUserClaims(
                "attacker-google-sub",
                "staff.unlinked@gmail.com",
                "Attacker",
                "https://lh3.googleusercontent.com/evil.png"));

        mockMvc.perform(post("/api/v1/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("idToken", "unlinked-staff-token"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("GOOGLE_LINK_NOT_ALLOWED"));

        assertThat(userRepository.findByUsername("staff_unlinked").orElseThrow().getGoogleId()).isNull();
    }

    @Test
    void accountProfileApi_cannotClearEmployeeMandatoryFieldsOrUseNineDigitCccd() throws Exception {
        User staff = createUser(
                "staff_profile", "staff.profile@cinema.vn", "0905444666", "048099444666",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode());
        staff.setAvatarUrl("https://res.cloudinary.com/demo/staff-profile.jpg");
        staff = userRepository.save(staff);
        String staffToken = jwtTokenProvider.generateAccessToken(staff);

        mockMvc.perform(patch("/api/v1/account/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"citizenId\":null}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.citizenId").exists());

        mockMvc.perform(patch("/api/v1/account/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"citizenId\":\"123456789\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.citizenId").exists());

        mockMvc.perform(patch("/api/v1/account/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dateOfBirth\":null}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.dateOfBirth").exists());

        mockMvc.perform(patch("/api/v1/account/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"gender\":null}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.gender").exists());

        mockMvc.perform(patch("/api/v1/account/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cinemaId\":" + activeCinema2Id + "}"))
                .andExpect(status().isBadRequest());

        User reloaded = userRepository.findById(staff.getId()).orElseThrow();
        assertThat(reloaded.getCitizenId()).isEqualTo("048099444666");
        assertThat(reloaded.getDateOfBirth()).isEqualTo(LocalDate.of(2000, 1, 15));
        assertThat(reloaded.getGender()).isEqualTo("MALE");
        assertThat(reloaded.getCinemaId()).isEqualTo(activeCinema1Id);
    }

    @Test
    void adminEditAndTransferCinema_updatesCinemaRejectsInvalidCinemaAndRejectsUsernameOrRoleChange()
            throws Exception {
        User staff = createUser(
                "staff_edit", "staff.edit@cinema.vn", "0905888111", "048099888111",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode());
        staff.setAvatarUrl("https://res.cloudinary.com/demo/staff-edit.jpg");
        staff = userRepository.save(staff);

        // GET list che CCCD, GET detail trả CCCD đầy đủ cho ADMIN
        mockMvc.perform(get("/api/v1/admin/employees")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].maskedCitizenId").value("********8111"))
                .andExpect(jsonPath("$.data.content[0].citizenId").doesNotExist());

        mockMvc.perform(get("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("staff_edit"))
                .andExpect(jsonPath("$.data.citizenId").value("048099888111"))
                .andExpect(jsonPath("$.data.cinemaId").value(activeCinema1Id));

        // Chuyển rạp thành công
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cinemaId\":" + activeCinema2Id + ",\"fullName\":\"Nhân Viên Đã Sửa\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.cinemaId").value(activeCinema2Id))
                .andExpect(jsonPath("$.data.cinemaName").value("Galaxy Đà Nẵng Center"))
                .andExpect(jsonPath("$.data.fullName").value("Nhân Viên Đã Sửa"));

        // Rạp không hoạt động hoặc không tồn tại bị từ chối
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cinemaId\":" + inactiveCinemaId + "}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("CINEMA_INACTIVE"));

        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cinemaId\":999999}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("CINEMA_NOT_FOUND"));

        // Không sửa được username, role, password hoặc avatarUrl
        for (String forbiddenBody : new String[]{
                "{\"username\":\"new_username\"}",
                "{\"role\":\"ADMIN\"}",
                "{\"password\":\"HackPass1\"}",
                "{\"avatarUrl\":\"https://evil.test/hack.png\"}"
        }) {
            mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(forbiddenBody))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));
        }

        // Không được xóa trường bắt buộc hoặc đặt CCCD 9 số khi sửa nhân viên
        for (String invalidBody : new String[]{
                "{\"citizenId\":null}",
                "{\"citizenId\":\"123456789\"}",
                "{\"cinemaId\":null}",
                "{\"dateOfBirth\":null}"
        }) {
            mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(invalidBody))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));
        }

        // Multipart PATCH có thể thay avatar mới và dọn avatar cũ
        MockMultipartHttpServletRequestBuilder patchMultipart = multipart("/api/v1/admin/employees/" + staff.getId());
        patchMultipart.with(req -> {
            req.setMethod("PATCH");
            return req;
        });
        User staffWithPublicId = userRepository.findById(staff.getId()).orElseThrow();
        staffWithPublicId.setAvatarUrl("https://res.cloudinary.com/demo/image/upload/v1/cinema/employees/avatars/old_one.jpg");
        userRepository.save(staffWithPublicId);

        mockMvc.perform(patchMultipart
                        .file(new MockMultipartFile("avatar", "new.jpg", "image/jpeg", VALID_JPEG))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.avatarSource").value("UPLOAD"));
        verify(avatarStorageService).deleteAvatarQuietly("cinema/employees/avatars/old_one");

        User reloaded = userRepository.findById(staff.getId()).orElseThrow();
        assertThat(reloaded.getUsername()).isEqualTo("staff_edit");
        assertThat(reloaded.getRole()).isEqualTo(Role.NHAN_VIEN);
        assertThat(reloaded.getCinemaId()).isEqualTo(activeCinema2Id);
    }

    @Test
    void adminEditEmployee_partialUpdateNormalizesAndPreservesUnmodifiedFields() throws Exception {
        User staff = createUser(
                "staff_partial", "staff.partial@cinema.vn", "0905111333", "048099111333",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode());
        staff.setAddress("100 Nguyễn Văn Linh");
        staff.setAvatarUrl("https://res.cloudinary.com/demo/image/upload/v1/cinema/employees/avatars/partial.jpg");
        staff = userRepository.save(staff);
        String passwordHash = staff.getPassword();

        // GET chi tiết trả username (chỉ đọc) và không lộ mật khẩu/hash
        MvcResult getResult = mockMvc.perform(get("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("staff_partial"))
                .andExpect(jsonPath("$.data.password").doesNotExist())
                .andReturn();
        assertThat(getResult.getResponse().getContentAsString()).doesNotContain(passwordHash);

        // PATCH một phần: fullName, phoneNumber (+84 -> 0), citizenId; các trường khác giữ nguyên
        MvcResult patchResult = mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "  Trần Thị B  ",
                                  "phoneNumber": "+84905111444",
                                  "citizenId": "048099111444"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("staff_partial"))
                .andExpect(jsonPath("$.data.fullName").value("Trần Thị B"))
                .andExpect(jsonPath("$.data.phoneNumber").value("0905111444"))
                .andExpect(jsonPath("$.data.citizenId").value("048099111444"))
                .andExpect(jsonPath("$.data.email").value("staff.partial@cinema.vn"))
                .andExpect(jsonPath("$.data.dateOfBirth").value("2000-01-15"))
                .andExpect(jsonPath("$.data.gender").value("MALE"))
                .andExpect(jsonPath("$.data.address").value("100 Nguyễn Văn Linh"))
                .andExpect(jsonPath("$.data.cinemaId").value(activeCinema1Id))
                .andExpect(jsonPath("$.data.password").doesNotExist())
                .andReturn();
        assertThat(patchResult.getResponse().getContentAsString()).doesNotContain(passwordHash);

        // PATCH một phần khác: email, dateOfBirth, gender, address; các trường trước đó giữ nguyên
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "PARTIAL.NEW@Cinema.VN",
                                  "dateOfBirth": "1999-03-15",
                                  "gender": "Nữ",
                                  "address": "  123 Lê Duẩn, Đà Nẵng  "
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fullName").value("Trần Thị B"))
                .andExpect(jsonPath("$.data.phoneNumber").value("0905111444"))
                .andExpect(jsonPath("$.data.citizenId").value("048099111444"))
                .andExpect(jsonPath("$.data.email").value("partial.new@cinema.vn"))
                .andExpect(jsonPath("$.data.dateOfBirth").value("1999-03-15"))
                .andExpect(jsonPath("$.data.gender").value("FEMALE"))
                .andExpect(jsonPath("$.data.address").value("123 Lê Duẩn, Đà Nẵng"));

        // Có thể xóa địa chỉ tùy chọn bằng chuỗi rỗng mà không ảnh hưởng trường khác
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"address\":\"   \"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.address").isEmpty())
                .andExpect(jsonPath("$.data.fullName").value("Trần Thị B"));
    }

    @Test
    void adminEditEmployee_duplicateChecksAllowOwnValuesAndRejectOtherUsersValues() throws Exception {
        User other = userRepository.save(createUser(
                "other_user_dup", "other.dup@cinema.vn", "0905222111", "048099222111",
                Role.KHACH_HANG, null, RecordStatus.ACTIVE.getCode()));
        assertThat(other.getId()).isNotNull();

        User staff = userRepository.save(createUser(
                "staff_dup", "staff.dup@cinema.vn", "0905222222", "048099222222",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode()));

        // Giữ lại giá trị hiện tại của chính nhân viên (kể cả viết hoa email hoặc +84 SĐT) phải thành công
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "STAFF.DUP@CINEMA.VN",
                                  "phoneNumber": "+84905222222",
                                  "citizenId": "048099222222"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("staff.dup@cinema.vn"))
                .andExpect(jsonPath("$.data.phoneNumber").value("0905222222"))
                .andExpect(jsonPath("$.data.citizenId").value("048099222222"));

        // Trùng email tài khoản khác -> 409 EMAIL_EXISTS
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"OTHER.DUP@cinema.vn\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("EMAIL_EXISTS"))
                .andExpect(jsonPath("$.errors.email").exists());

        // Trùng SĐT tài khoản khác (sau chuẩn hóa +84 -> 0) -> 409 PHONE_EXISTS
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phoneNumber\":\"+84905222111\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("PHONE_EXISTS"))
                .andExpect(jsonPath("$.errors.phoneNumber").exists());

        // Trùng CCCD tài khoản khác -> 409 CITIZEN_ID_EXISTS
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"citizenId\":\"048099222111\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("CITIZEN_ID_EXISTS"))
                .andExpect(jsonPath("$.errors.citizenId").exists());
    }

    @Test
    void adminEditEmployee_rejectsForbiddenFieldsInJsonAndMultipartAndRejectsInvalidAvatar() throws Exception {
        User staff = createUser(
                "staff_forbidden", "staff.forbidden@cinema.vn", "0905333111", "048099333111",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode());
        staff.setAvatarUrl("https://res.cloudinary.com/demo/image/upload/v1/cinema/employees/avatars/keep.jpg");
        staff = userRepository.save(staff);

        // JSON PATCH từ chối status
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":2}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));

        // Multipart PATCH từ chối username, password, role, status, avatarUrl
        for (String forbiddenParam : new String[]{"username", "password", "role", "status", "avatarUrl"}) {
            MockMultipartHttpServletRequestBuilder patchMultipart = multipart("/api/v1/admin/employees/" + staff.getId());
            patchMultipart.with(req -> {
                req.setMethod("PATCH");
                return req;
            });
            mockMvc.perform(patchMultipart
                            .param(forbiddenParam, "tamper")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));
        }

        // Multipart PATCH với avatar giả mạo -> 400 VALIDATION_ERROR, không upload và không xóa ảnh cũ
        MockMultipartHttpServletRequestBuilder spoofedPatch = multipart("/api/v1/admin/employees/" + staff.getId());
        spoofedPatch.with(req -> {
            req.setMethod("PATCH");
            return req;
        });
        MockMultipartFile spoofedAvatar = new MockMultipartFile(
                "avatar", "fake.jpg", "image/jpeg", "not-an-image".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(spoofedPatch
                        .file(spoofedAvatar)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors.avatar").exists());

        verify(avatarStorageService, never()).uploadEmployeeAvatar(any(), anyString());
        verify(avatarStorageService, never()).deleteAvatarQuietly(anyString());
    }

    @Test
    void adminEditEmployee_requiresAdminRole() throws Exception {
        User staff = userRepository.save(createUser(
                "staff_authz", "staff.authz@cinema.vn", "0905444111", "048099444111",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode()));
        User customer = userRepository.save(createUser(
                "customer_authz", "customer.authz@cinema.vn", "0905444222", "048099444222",
                Role.KHACH_HANG, null, RecordStatus.ACTIVE.getCode()));
        String customerToken = jwtTokenProvider.generateAccessToken(customer);

        mockMvc.perform(get("/api/v1/admin/employees/" + staff.getId()))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"No Auth\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Customer Hack\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));
    }

    @Test
    void adminResetEmployeePassword_updatesPasswordAndAllowsLoginWithNewPasswordOnly() throws Exception {
        User staff = userRepository.save(createUser(
                "staff_pwd_ok", "staff.pwd.ok@cinema.vn", "0905555111", "048099555111",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode()));

        MvcResult result = mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId() + "/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "newPassword": "NewSecret@456",
                                  "confirmPassword": "NewSecret@456"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.message").value("Đặt lại mật khẩu nhân viên thành công"))
                .andExpect(jsonPath("$.data").doesNotExist())
                .andReturn();

        String body = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(body).doesNotContain("Secret@123", "NewSecret@456", "$2a$", "$2b$");

        User reloaded = userRepository.findById(staff.getId()).orElseThrow();
        assertThat(passwordEncoder.matches("NewSecret@456", reloaded.getPassword())).isTrue();
        assertThat(passwordEncoder.matches("Secret@123", reloaded.getPassword())).isFalse();

        // Đăng nhập bằng mật khẩu mới thành công
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "staff_pwd_ok",
                                  "password": "NewSecret@456"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());

        // Mật khẩu cũ không còn đăng nhập được
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "staff_pwd_ok",
                                  "password": "Secret@123"
                                }
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("INVALID_CREDENTIALS"));
    }

    @Test
    void adminResetEmployeePassword_setsPasswordForGoogleEmployeeAndPreservesGoogleId() throws Exception {
        User googleStaff = createUser(
                "staff_pwd_google", "staff.pwd.google@cinema.vn", "0905555333", "048099555333",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode());
        googleStaff.setPassword(null);
        googleStaff.setGoogleId("google-sub-emp-1");
        googleStaff = userRepository.save(googleStaff);

        mockMvc.perform(patch("/api/v1/admin/employees/" + googleStaff.getId() + "/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "newPassword": "NewSecret@456",
                                  "confirmPassword": "NewSecret@456"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.message").value("Đặt lại mật khẩu nhân viên thành công"))
                .andExpect(jsonPath("$.data").doesNotExist());

        User reloaded = userRepository.findById(googleStaff.getId()).orElseThrow();
        assertThat(reloaded.getGoogleId()).isEqualTo("google-sub-emp-1");
        assertThat(passwordEncoder.matches("NewSecret@456", reloaded.getPassword())).isTrue();

        // Nhân viên Google sau khi được cấp mật khẩu nội bộ có thể đăng nhập bằng mật khẩu mới
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "staff_pwd_google",
                                  "password": "NewSecret@456"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());
    }

    @Test
    void adminResetEmployeePassword_validatesPolicyConfirmUnknownFieldsAndTarget() throws Exception {
        User staff = userRepository.save(createUser(
                "staff_pwd_val", "staff.pwd.val@cinema.vn", "0905555222", "048099555222",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode()));
        User disabledStaff = userRepository.save(createUser(
                "staff_pwd_disabled", "staff.pwd.disabled@cinema.vn", "0905555444", "048099555444",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.DELETED.getCode()));
        User customer = userRepository.save(createUser(
                "cust_pwd_target", "cust.pwd.target@cinema.vn", "0905555555", "048099555555",
                Role.KHACH_HANG, null, RecordStatus.ACTIVE.getCode()));

        // Từ chối trường ngoài hợp đồng: currentPassword, role, userId -> 400 INVALID_REQUEST
        for (String extraBody : new String[]{
                """
                {
                  "currentPassword": "Secret@123",
                  "newPassword": "NewSecret@456",
                  "confirmPassword": "NewSecret@456"
                }
                """,
                """
                {
                  "newPassword": "NewSecret@456",
                  "confirmPassword": "NewSecret@456",
                  "role": "ADMIN"
                }
                """,
                """
                {
                  "newPassword": "NewSecret@456",
                  "confirmPassword": "NewSecret@456",
                  "userId": 1
                }
                """
        }) {
            mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId() + "/password")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(extraBody))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));
        }

        // Mật khẩu mới yếu -> 400 VALIDATION_ERROR (errors.newPassword)
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId() + "/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "newPassword": "weak",
                                  "confirmPassword": "weak"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors.newPassword").exists());

        // Mật khẩu mới quá 72 byte UTF-8 -> 400 VALIDATION_ERROR (errors.newPassword)
        String over72Bytes = "Aa1" + "é".repeat(35);
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId() + "/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "newPassword", over72Bytes,
                                "confirmPassword", over72Bytes))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors.newPassword").exists());

        // Mật khẩu mới trùng mật khẩu cũ -> 400 VALIDATION_ERROR (errors.newPassword)
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId() + "/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "newPassword": "Secret@123",
                                  "confirmPassword": "Secret@123"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors.newPassword").exists());

        // confirmPassword không khớp -> 400 VALIDATION_ERROR (errors.confirmPassword)
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId() + "/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "newPassword": "NewSecret@456",
                                  "confirmPassword": "Mismatch@456"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors.confirmPassword").exists());

        // Nhân viên không tồn tại -> 404 EMPLOYEE_NOT_FOUND
        mockMvc.perform(patch("/api/v1/admin/employees/999999/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "newPassword": "NewSecret@456",
                                  "confirmPassword": "NewSecret@456"
                                }
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("EMPLOYEE_NOT_FOUND"));

        // Target không phải NHAN_VIEN -> 404 EMPLOYEE_NOT_FOUND
        mockMvc.perform(patch("/api/v1/admin/employees/" + customer.getId() + "/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "newPassword": "NewSecret@456",
                                  "confirmPassword": "NewSecret@456"
                                }
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("EMPLOYEE_NOT_FOUND"));

        // Nhân viên bị vô hiệu hóa -> 403 ACCOUNT_DISABLED
        mockMvc.perform(patch("/api/v1/admin/employees/" + disabledStaff.getId() + "/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "newPassword": "NewSecret@456",
                                  "confirmPassword": "NewSecret@456"
                                }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("ACCOUNT_DISABLED"));

        // PATCH /api/v1/admin/employees/{id} vẫn từ chối trường password trong JSON
        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"password\":\"NewSecret@456\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));
    }

    @Test
    void adminResetEmployeePassword_requiresAdminRole() throws Exception {
        User staff = userRepository.save(createUser(
                "staff_pwd_authz", "staff.pwd.authz@cinema.vn", "0905555666", "048099555666",
                Role.NHAN_VIEN, activeCinema1Id, RecordStatus.ACTIVE.getCode()));
        User customer = userRepository.save(createUser(
                "cust_pwd_authz", "cust.pwd.authz@cinema.vn", "0905555777", "048099555777",
                Role.KHACH_HANG, null, RecordStatus.ACTIVE.getCode()));
        String staffToken = jwtTokenProvider.generateAccessToken(staff);
        String customerToken = jwtTokenProvider.generateAccessToken(customer);

        String payload = """
                {
                  "newPassword": "NewSecret@456",
                  "confirmPassword": "NewSecret@456"
                }
                """;

        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId() + "/password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId() + "/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        mockMvc.perform(patch("/api/v1/admin/employees/" + staff.getId() + "/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));
    }

    private User createUser(
            String username,
            String email,
            String phone,
            String citizenId,
            Role role,
            Long cinemaId,
            int status) {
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
        user.setStatus(status);
        return user;
    }

    private void seedBookingForUser(Long userId, String bookingCode) {
        Integer roomCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM phong_chieu", Integer.class);
        if (roomCount == null || roomCount == 0) {
            jdbcTemplate.update(
                    "INSERT INTO phong_chieu (rap_id, ten_phong, so_hang, so_cot, trang_thai) VALUES (?, ?, ?, ?, ?)",
                    activeCinema1Id, "Phòng 01", 5, 8, 1);
            jdbcTemplate.update(
                    "INSERT INTO phim (ten_phim, thoi_luong, nhan_tuoi, ngay_khoi_chieu, ngay_ket_thuc, "
                            + "dao_dien, dien_vien, hang_san_xuat, trailer_url, poster_url, noi_dung, trang_thai) "
                            + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    "Test Movie", 120, "T13", LocalDate.now().minusDays(1), LocalDate.now().plusDays(10),
                    "Dir", "Actor", "Studio", "https://example.test/t", "https://example.test/p.jpg", "Desc", 1);
            Long roomId = jdbcTemplate.queryForObject("SELECT id FROM phong_chieu LIMIT 1", Long.class);
            Long movieId = jdbcTemplate.queryForObject("SELECT id FROM phim LIMIT 1", Long.class);
            jdbcTemplate.update(
                    "INSERT INTO suat_chieu (phim_id, phong_chieu_id, bat_dau, ket_thuc, trang_thai) VALUES (?, ?, ?, ?, ?)",
                    movieId, roomId, LocalDateTime.now().plusDays(1), LocalDateTime.now().plusDays(1).plusHours(2), 1);
        }
        Long showtimeId = jdbcTemplate.queryForObject("SELECT id FROM suat_chieu LIMIT 1", Long.class);
        jdbcTemplate.update(
                "INSERT INTO dat_ve (ma_dat_ve, nguoi_dung_id, suat_chieu_id, kenh, ten_nguoi_nhan, "
                        + "sdt_nguoi_nhan, email_nguoi_nhan, tong_tien, tien_giam, thanh_tien, "
                        + "trang_thai_dat_ve, thanh_toan_luc) "
                        + "VALUES (?, ?, ?, 'ONLINE', 'Receiver', '0900123456', 'recv@example.test', "
                        + "100000, 0, 100000, 'DA_THANH_TOAN', ?)",
                bookingCode, userId, showtimeId, LocalDateTime.now());
    }
}
