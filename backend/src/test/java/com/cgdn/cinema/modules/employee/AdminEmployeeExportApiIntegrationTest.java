package com.cgdn.cinema.modules.employee;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import com.cgdn.cinema.security.JwtTokenProvider;
import com.google.firebase.auth.FirebaseAuth;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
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
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:employee_export_api_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1",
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
class AdminEmployeeExportApiIntegrationTest {

    private static final String XLSX_MEDIA_TYPE =
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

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

    private Long cinemaId;
    private String adminToken;
    private String testPasswordHash;

    @BeforeEach
    void setUp() {
        jdbcTemplate.update("""
                INSERT INTO rap (ten_rap, thanh_pho, dia_chi, so_dien_thoai,
                                 gio_mo_cua, gio_dong_cua, hinh_anh_url, trang_thai)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, "Excel Test Cinema", "Da Nang", "1 Excel Street", "02360000002",
                LocalTime.of(8, 0), LocalTime.of(23, 0), "https://example.test/excel.jpg", 1);
        cinemaId = jdbcTemplate.queryForObject(
                "SELECT id FROM rap WHERE ten_rap = ?", Long.class, "Excel Test Cinema");

        User admin = userRepository.save(createUser(
                "excel_test_admin", "excel.admin@example.test", "0902999999", "048099100001",
                Role.ADMIN, null, RecordStatus.ACTIVE.getCode(), "admin"));
        adminToken = jwtTokenProvider.generateAccessToken(admin);
        testPasswordHash = passwordEncoder.encode("Secret@123");
    }

    @Test
    void exportAll_returnsOneSheetWithAllRowsAndReadableHeaders() throws Exception {
        User working = saveStaff("excel_working", 1, RecordStatus.ACTIVE.getCode());
        User disabled = saveStaff("excel_disabled", 2, RecordStatus.DELETED.getCode());

        MvcResult result = mockMvc.perform(get("/api/admin/employees/export")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, XLSX_MEDIA_TYPE))
                .andExpect(header().string(
                        HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"danh-sach-nhan-vien.xlsx\""))
                .andReturn();

        try (Workbook workbook = WorkbookFactory.create(
                new ByteArrayInputStream(result.getResponse().getContentAsByteArray()))) {
            assertThat(workbook.getNumberOfSheets()).isEqualTo(1);
            assertThat(workbook.getSheetName(0)).isEqualTo("Nh\u00e2n vi\u00ean");
            var sheet = workbook.getSheetAt(0);
            assertThat(sheet.getPhysicalNumberOfRows()).isEqualTo(3);
            assertThat(rowValues(sheet.getRow(0))).containsExactly(
                    "ID", "M\u00e3 nh\u00e2n vi\u00ean", "H\u1ecd v\u00e0 t\u00ean", "T\u00ean t\u00e0i kho\u1ea3n", "Email",
                    "S\u1ed1 \u0111i\u1ec7n tho\u1ea1i", "Tr\u1ea1ng th\u00e1i l\u00e0m vi\u1ec7c", "Tr\u1ea1ng th\u00e1i t\u00e0i kho\u1ea3n", "Vai tr\u00f2");

            List<String> exportedStatuses = new ArrayList<>();
            List<String> exportedUsernames = new ArrayList<>();
            for (int rowIndex = 1; rowIndex < sheet.getPhysicalNumberOfRows(); rowIndex++) {
                Row row = sheet.getRow(rowIndex);
                exportedUsernames.add(row.getCell(3).getStringCellValue());
                exportedStatuses.add(row.getCell(6).getStringCellValue());
            }
            assertThat(exportedUsernames).containsExactlyInAnyOrder(
                    working.getUsername(), disabled.getUsername());
            assertThat(exportedStatuses).contains("\u0110ang l\u00e0m vi\u1ec7c", "V\u00f4 hi\u1ec7u h\u00f3a");
            assertThat(sheet.getPaneInformation().isFreezePane()).isTrue();
        }
    }

    @Test
    void exportUsesSelectedTabAndKeywordAndDoesNotPaginate() throws Exception {
        List<User> staff = new ArrayList<>();
        for (int index = 0; index < 12; index++) {
            staff.add(saveStaff("excel_staff_" + index, index + 10, RecordStatus.ACTIVE.getCode()));
        }
        saveStaff("other_employee", 99, RecordStatus.ACTIVE.getCode());
        saveStaff("disabled_excel_staff", 98, RecordStatus.DELETED.getCode());

        MvcResult result = mockMvc.perform(get("/api/admin/employees/export")
                        .param("tab", "WORKING")
                        .param("keyword", "excel_staff_")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andReturn();

        try (Workbook workbook = WorkbookFactory.create(
                new ByteArrayInputStream(result.getResponse().getContentAsByteArray()))) {
            var sheet = workbook.getSheetAt(0);
            assertThat(sheet.getPhysicalNumberOfRows()).isEqualTo(staff.size() + 1);
            for (int rowIndex = 1; rowIndex < sheet.getPhysicalNumberOfRows(); rowIndex++) {
                assertThat(sheet.getRow(rowIndex).getCell(3).getStringCellValue())
                        .startsWith("excel_staff_");
                assertThat(sheet.getRow(rowIndex).getCell(6).getStringCellValue())
                        .isEqualTo("Đang làm việc");
            }
        }
    }

    @Test
    void export_requiresAdminRole() throws Exception {
        User staff = saveStaff("excel_auth_staff", 50, RecordStatus.ACTIVE.getCode());
        String staffToken = jwtTokenProvider.generateAccessToken(staff);

        mockMvc.perform(get("/api/admin/employees/export"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/admin/employees/export")
                        .header(HttpHeaders.AUTHORIZATION, bearer(staffToken)))
                .andExpect(status().isForbidden());
    }

    private User saveStaff(String username, int sequence, int status) {
        User staff = createUser(
                username,
                username + "@example.test",
                String.format("0902%06d", sequence),
                String.format("048099%06d", sequence),
                Role.NHAN_VIEN,
                cinemaId,
                status,
                testPasswordHash);
        return userRepository.save(staff);
    }

    private User createUser(
            String username,
            String email,
            String phone,
            String citizenId,
            Role role,
            Long userCinemaId,
            int status,
            String password) {
        User user = new User();
        user.setUsername(username);
        user.setPassword(password);
        user.setFullName("Export Test " + username);
        user.setEmail(email);
        user.setPhoneNumber(phone);
        user.setDateOfBirth(LocalDate.of(2000, 1, 15));
        user.setGender("MALE");
        user.setCitizenId(citizenId);
        user.setRole(role);
        user.setCinemaId(userCinemaId);
        user.setStatus(status);
        return user;
    }

    private List<String> rowValues(Row row) {
        List<String> values = new ArrayList<>();
        for (int column = 0; column < row.getLastCellNum(); column++) {
            values.add(row.getCell(column).getStringCellValue());
        }
        return values;
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }
}
