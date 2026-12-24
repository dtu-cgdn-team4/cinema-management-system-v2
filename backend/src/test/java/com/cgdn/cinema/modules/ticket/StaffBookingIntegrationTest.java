package com.cgdn.cinema.modules.ticket;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import com.cgdn.cinema.security.CustomUserDetails;
import com.cgdn.cinema.security.JwtTokenProvider;
import com.google.firebase.auth.FirebaseAuth;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:staff_booking_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration",
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.jpa.open-in-view=false",
        "spring.jpa.show-sql=false",
        "logging.level.root=WARN",
        "debug=false"
})
@AutoConfigureMockMvc
@Import(StaffBookingIntegrationTest.FixedClockConfiguration.class)
@Transactional
class StaffBookingIntegrationTest {

    // 2026-11-25T11:00:00Z == 2026-11-25 18:00:00 Asia/Ho_Chi_Minh
    private static final LocalDateTime NOW = LocalDateTime.of(2026, 11, 25, 18, 0);

    @TestConfiguration(proxyBeanMethods = false)
    static class FixedClockConfiguration {

        @Bean
        @Primary
        Clock staffBookingTestClock() {
            return Clock.fixed(Instant.parse("2026-11-25T11:00:00Z"), ZoneOffset.UTC);
        }
    }

    @MockitoBean
    private FirebaseAuth firebaseAuth;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private UserRepository users;

    @Autowired
    private JwtTokenProvider tokens;

    private String staffCinema1Token;
    private String adminToken;
    private String customerToken;

    @BeforeEach
    void setUpFixture() {
        jdbc.update("""
                insert into rap (id, ten_rap, thanh_pho, dia_chi, so_dien_thoai,
                                 gio_mo_cua, gio_dong_cua, hinh_anh_url) values
                (1001, 'Lumière Đà Nẵng Center', 'Đà Nẵng', '910A Ngô Quyền', '0236111111',
                 '08:00:00', '23:30:00', 'https://example.test/c1.jpg'),
                (1002, 'Lumière Landmark 81', 'TP. HCM', '720A Điện Biên Phủ', '0287222222',
                 '08:00:00', '23:30:00', 'https://example.test/c2.jpg')
                """);
        jdbc.update("""
                insert into phong_chieu (id, rap_id, ten_phong, so_hang, so_cot) values
                (2001, 1001, 'Phòng 03', 8, 12),
                (2002, 1002, 'Phòng 01', 8, 12)
                """);
        jdbc.update("""
                insert into nguoi_dung (id, tai_khoan, ho_ten, email, so_dien_thoai, vai_tro, rap_id) values
                (101, 'staff_dn', 'Minh Anh', 'staff-dn@example.test', '0901000001', 'NHAN_VIEN', 1001),
                (102, 'staff_hcm', 'Quang Vũ', 'staff-hcm@example.test', '0901000002', 'NHAN_VIEN', 1002),
                (103, 'admin_sys', 'Quản Trị', 'admin@example.test', '0901000003', 'ADMIN', null),
                (104, 'khach_an', 'Nguyễn Văn An', 'an@example.test', '0905123456', 'KHACH_HANG', null)
                """);
        jdbc.update("""
                insert into phim (id, ten_phim, thoi_luong, nhan_tuoi, ngay_khoi_chieu, ngay_ket_thuc,
                                  dao_dien, dien_vien, hang_san_xuat, trailer_url, poster_url, noi_dung)
                values (3001, 'Đào, Phở và Piano', 100, 'T13', '2026-01-01', '2026-12-31',
                        'Phi Tiến Sơn', 'Doãn Quốc Đam', 'Studio', '', '', 'Phim lịch sử')
                """);
        jdbc.update("""
                insert into suat_chieu (id, phim_id, phong_chieu_id, bat_dau, ket_thuc) values
                (4001, 3001, 2001, ?, ?),
                (4002, 3001, 2001, ?, ?),
                (4003, 3001, 2001, ?, ?),
                (4004, 3001, 2002, ?, ?)
                """,
                NOW.plusHours(1), NOW.plusHours(3),
                NOW.plusDays(1), NOW.plusDays(1).plusHours(2),
                NOW.minusHours(4), NOW.minusMinutes(1),
                NOW.plusHours(2), NOW.plusHours(4));
        jdbc.update("""
                insert into ghe (id, phong_chieu_id, ten_hang, so_ghe, vi_tri_cot, loai_ghe) values
                (5001, 2001, 'F', 5, 5, 'VIP'),
                (5002, 2001, 'F', 6, 6, 'VIP'),
                (5003, 2001, 'D', 4, 4, 'THUONG'),
                (5004, 2001, 'C', 3, 3, 'THUONG'),
                (5005, 2002, 'A', 1, 1, 'THUONG')
                """);

        // Rạp 1001:
        // 6001: ONLINE PENDING hôm nay, 2 ghế F5 F6
        // 6002: TAI_QUAY PENDING ngày mai, khách vãng lai, 1 ghế D4
        // 6003: ONLINE COLLECTED hôm nay, 1 ghế C3
        // 6004: ONLINE EXPIRED (suất kết thúc NOW - 1 phút), 1 ghế F5
        // 6005: TEST_UNPAID -> không xuất hiện
        // Rạp 1002:
        // 6006: ONLINE PENDING hôm nay -> staff 1001 không được thấy
        jdbc.update("""
                insert into dat_ve (id, ma_dat_ve, nguoi_dung_id, suat_chieu_id, kenh, nhan_vien_id,
                                    ten_nguoi_nhan, sdt_nguoi_nhan, email_nguoi_nhan,
                                    tong_tien, tien_giam, thanh_tien, trang_thai_dat_ve,
                                    thanh_toan_luc, nhan_ve_luc, ngay_tao) values
                (6001, 'VE-20261125-01', 104, 4001, 'ONLINE', null,
                 'Nguyễn Văn An', '0905123456', 'an@example.test',
                 180000, 0, 180000, 'DA_THANH_TOAN', ?, null, ?),
                (6002, 'VE-20261125-02', null, 4002, 'TAI_QUAY', 101,
                 null, '0912456789', null,
                 90000, 0, 90000, 'DA_THANH_TOAN', ?, null, ?),
                (6003, 'VE-20261125-03', 104, 4001, 'ONLINE', null,
                 'Lê Hoàng Minh', '0987654321', 'minh@example.test',
                 95000, 0, 95000, 'DA_THANH_TOAN', ?, ?, ?),
                (6004, 'VE-20261124-09', 104, 4003, 'ONLINE', null,
                 'Phạm Minh Tuấn', '0918334556', 'tuan@example.test',
                 90000, 0, 90000, 'DA_THANH_TOAN', ?, null, ?),
                (6005, 'VE-UNPAID-99', 104, 4001, 'ONLINE', null,
                 'Unpaid User', '0999111222', 'unpaid@example.test',
                 90000, 0, 90000, 'TEST_UNPAID', ?, null, ?),
                (6006, 'VE-HCM-01', 104, 4004, 'ONLINE', null,
                 'Khách HCM', '0933444555', 'hcm@example.test',
                 90000, 0, 90000, 'DA_THANH_TOAN', ?, null, ?)
                """,
                NOW.minusHours(5), NOW.minusHours(5),
                NOW.minusHours(4), NOW.minusHours(4),
                NOW.minusHours(3), NOW.minusMinutes(20), NOW.minusHours(3),
                NOW.minusDays(1), NOW.minusDays(1),
                NOW.minusHours(2), NOW.minusHours(2),
                NOW.minusHours(1), NOW.minusHours(1));
        jdbc.update("update dat_ve set so_lan_in_ve = 1 where id = 6003");

        jdbc.update("""
                insert into ghe_suat_chieu (suat_chieu_id, ghe_id, nguoi_dung_id, dat_ve_id, gia, trang_thai_ghe) values
                (4001, 5001, 104, 6001, 90000, 'DA_THANH_TOAN'),
                (4001, 5002, 104, 6001, 90000, 'DA_THANH_TOAN'),
                (4002, 5003, null, 6002, 90000, 'DA_THANH_TOAN'),
                (4001, 5004, 104, 6003, 95000, 'DA_THANH_TOAN'),
                (4003, 5001, 104, 6004, 90000, 'DA_THANH_TOAN'),
                (4004, 5005, 104, 6006, 90000, 'DA_THANH_TOAN')
                """);

        jdbc.update("""
                insert into thanh_toan (id, dat_ve_id, phuong_thuc, so_tien, ma_giao_dich,
                                        trang_thai_thanh_toan, thoi_diem) values
                (9001, 6001, 'PAYPAL', 180000, 'PP-001', 'THANH_CONG', ?)
                """, NOW.minusHours(5));

        staffCinema1Token = tokenFor(101L);
        adminToken = tokenFor(103L);
        customerToken = tokenFor(104L);
    }

    @Test
    void listsBookingsScopedToStaffCinemaWithCountsAndPagination() throws Exception {
        mvc.perform(get("/api/v1/staff/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("cinemaId", "1002"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookings.totalElements").value(4))
                .andExpect(jsonPath("$.data.bookings.content", hasSize(4)))
                .andExpect(jsonPath("$.data.bookings.content[0].bookingCode").value("VE-20261125-03"))
                .andExpect(jsonPath("$.data.bookings.content[0].pickupStatus").value("COLLECTED"))
                .andExpect(jsonPath("$.data.bookings.content[2].bookingCode").value("VE-20261125-01"))
                .andExpect(jsonPath("$.data.bookings.content[2].seats", contains("F5", "F6")))
                .andExpect(jsonPath("$.data.bookings.content[2].pickupStatus").value("PENDING"))
                .andExpect(jsonPath("$.data.bookings.content[2].cccd").doesNotExist())
                .andExpect(jsonPath("$.data.counts.all").value(4))
                .andExpect(jsonPath("$.data.counts.pending").value(2))
                .andExpect(jsonPath("$.data.counts.collected").value(1))
                .andExpect(jsonPath("$.data.counts.expired").value(1))
                .andExpect(jsonPath("$.data.counts.today").value(3));
    }

    @Test
    void adminSeesAllCinemasAndCanFilterByCinemaId() throws Exception {
        mvc.perform(get("/api/v1/staff/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.counts.all").value(5));

        mvc.perform(get("/api/v1/staff/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .param("cinemaId", "1002"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookings.totalElements").value(1))
                .andExpect(jsonPath("$.data.bookings.content[0].bookingCode").value("VE-HCM-01"));
    }

    @Test
    void searchesByCodeAndSpacedPhoneNumberAndFiltersStatuses() throws Exception {
        mvc.perform(get("/api/v1/staff/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("keyword", "0905 123 456"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookings.content", hasSize(1)))
                .andExpect(jsonPath("$.data.bookings.content[0].bookingCode").value("VE-20261125-01"));

        mvc.perform(get("/api/v1/staff/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("keyword", "0999 888 777"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookings.content", hasSize(0)));

        mvc.perform(get("/api/v1/staff/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("status", "EXPIRED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookings.content", hasSize(1)))
                .andExpect(jsonPath("$.data.bookings.content[0].bookingCode").value("VE-20261124-09"))
                .andExpect(jsonPath("$.data.bookings.content[0].pickupStatus").value("EXPIRED"));
    }

    @Test
    void detailEnforcesCinemaIsolationAndQrErrorCode() throws Exception {
        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.seats", hasSize(2)))
                .andExpect(jsonPath("$.data.seats[0].ticketCode").value("VE-20261125-01-F5"))
                .andExpect(jsonPath("$.data.customer.cccd").doesNotExist());

        mvc.perform(get("/api/v1/staff/bookings/VE-HCM-01")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("source", "QR"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("QR_CODE_INVALID"))
                .andExpect(jsonPath("$.message").value("Mã QR không hợp lệ hoặc không tồn tại"));

        mvc.perform(get("/api/v1/staff/bookings/INVALID-CODE")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("source", "QR"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("QR_CODE_INVALID"));
    }

    @Test
    void resolvesPerSeatPdfQrCodeToItsBookingWithinCinemaScope() throws Exception {
        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01-F5")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("source", "QR"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookingCode").value("VE-20261125-01"))
                .andExpect(jsonPath("$.data.seats", hasSize(2)));

        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01-F9")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("source", "QR"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("QR_CODE_INVALID"));

        mvc.perform(get("/api/v1/staff/bookings/VE-HCM-01-A1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("source", "QR"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("QR_CODE_INVALID"));
    }

    @Test
    void collectsPendingBookingOnceAndRejectsSecondCollectOrExpiredBooking() throws Exception {
        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/collect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.pickupStatus").value("COLLECTED"))
                .andExpect(jsonPath("$.data.seatCount").value(2));

        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/collect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("BOOKING_ALREADY_COLLECTED"));

        mvc.perform(post("/api/v1/staff/bookings/VE-20261124-09/collect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("BOOKING_EXPIRED"));
    }

    @Test
    void collectSupportsIdempotentRetryAndGuardsPayloadReuse() throws Exception {
        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/collect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .header("Idempotency-Key", "idem-int-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookingCode").value("VE-20261125-01"))
                .andExpect(jsonPath("$.data.pickupStatus").value("COLLECTED"));

        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/collect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .header("Idempotency-Key", "idem-int-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookingCode").value("VE-20261125-01"))
                .andExpect(jsonPath("$.data.pickupStatus").value("COLLECTED"));

        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-02/collect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .header("Idempotency-Key", "idem-int-01"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));

        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/collect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .header("Idempotency-Key", "idem-int-02"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("BOOKING_ALREADY_COLLECTED"));
    }

    @Test
    void exportsOnePdfPagePerSeatWithoutMutatingCollectedTimestampAndBlocksExpired() throws Exception {
        MvcResult pendingPdf = mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,
                        "inline; filename=\"ve-VE-20261125-01.pdf\""))
                .andReturn();

        try (PdfReader reader = new PdfReader(pendingPdf.getResponse().getContentAsByteArray())) {
            assertThat(reader.getNumberOfPages()).isEqualTo(2);
        }
        LocalDateTime collectedAfterPendingPdf = jdbc.queryForObject(
                "select nhan_ve_luc from dat_ve where id = 6001", LocalDateTime.class);
        assertThat(collectedAfterPendingPdf).isNull();
        Integer printCount6001 = jdbc.queryForObject(
                "select so_lan_in_ve from dat_ve where id = 6001", Integer.class);
        assertThat(printCount6001).isEqualTo(1);

        // Lần gọi GET /pdf thứ 2 bị chặn, bắt buộc dùng /reprint-pdf kèm lý do
        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .accept(MediaType.APPLICATION_PDF))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("TICKET_REPRINT_REASON_REQUIRED"));

        // Đơn 6003 (đã COLLECTED trước đó) được backfill so_lan_in_ve = 1 nên GET /pdf cũng yêu cầu lý do
        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-03/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .accept(MediaType.APPLICATION_PDF))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("TICKET_REPRINT_REASON_REQUIRED"));

        mvc.perform(get("/api/v1/staff/bookings/VE-20261124-09/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .accept(MediaType.APPLICATION_PDF))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.errorCode").value("BOOKING_EXPIRED"));

        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-02/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .header(HttpHeaders.ORIGIN, "http://localhost:5174"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_EXPOSE_HEADERS,
                        containsString(HttpHeaders.CONTENT_DISPOSITION)));
    }

    @Test
    void enforcesReprintReasonLogsHistoryAlertsAndAdminVerification() throws Exception {
        // Vé chưa in lần đầu không thể dùng endpoint in lại
        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/reprint-pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reasonCode":"KET_GIAY"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));

        // In lần đầu vé 6001 & 6002
        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-02/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token))
                .andExpect(status().isOk());

        // Lý do KHAC thiếu mô tả -> 400
        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/reprint-pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reasonCode":"KHAC","reasonDetail":"ngan"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));

        // In lại lần 1 cho 6001 -> chưa cảnh báo bất thường, PDF có nhãn BẢN IN LẠI LẦN 1
        MvcResult reprint1 = mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/reprint-pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reasonCode":"KET_GIAY","reasonDetail":"Máy in kẹt cuộn giấy"}
                                """))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andReturn();
        try (PdfReader reader = new PdfReader(reprint1.getResponse().getContentAsByteArray())) {
            String pageText = new PdfTextExtractor(reader).getTextFromPage(1);
            assertThat(pageText).contains("BẢN IN LẠI LẦN 1");
        }

        // In lại lần 2 cho 6001 -> kích hoạt DON_VE_VUOT_NGUONG
        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/reprint-pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reasonCode":"MO_QR"}
                                """))
                .andExpect(status().isOk());

        // In lại lần 1 cho 6002 (lần thứ 3 trong ngày của nhân viên 101) -> kích hoạt NHAN_VIEN_VUOT_NGUONG
        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-02/reprint-pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reasonCode":"KHACH_MAT_RACH_VE"}
                                """))
                .andExpect(status().isOk());

        // Staff gọi API Admin bị chặn 403
        mvc.perform(get("/api/v1/admin/bookings/reprints")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token))
                .andExpect(status().isForbidden());

        // Admin xem lịch sử & cảnh báo (kiểm tra rõ alertType & tìm kiếm SĐT có khoảng trắng)
        mvc.perform(get("/api/v1/admin/bookings/reprints")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .param("onlyAlerts", "true")
                        .param("keyword", "0905 123 456"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.counts.totalReprints").value(3))
                .andExpect(jsonPath("$.data.counts.unverifiedAlerts").value(2))
                .andExpect(jsonPath("$.data.counts.flaggedStaffToday").value(1))
                .andExpect(jsonPath("$.data.reprints.content", hasSize(1)))
                .andExpect(jsonPath("$.data.reprints.content[0].alertType").value("DON_VE_VUOT_NGUONG"));

        mvc.perform(get("/api/v1/admin/bookings/reprints")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .param("onlyAlerts", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reprints.content", hasSize(2)))
                .andExpect(jsonPath("$.data.reprints.content[0].alertType").value("NHAN_VIEN_VUOT_NGUONG"))
                .andExpect(jsonPath("$.data.reprints.content[1].alertType").value("DON_VE_VUOT_NGUONG"));

        // Kiểm tra Accept: application/pdf khi lỗi validation vẫn trả 400 JSON (không bị 406)
        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/reprint-pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .accept(MediaType.APPLICATION_PDF)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reasonCode":""}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        Long firstAlertId = jdbc.queryForObject(
                "select id from lich_su_in_lai_ve where canh_bao_bat_thuong = true order by id desc limit 1",
                Long.class);
        // Staff bị chặn 403 khi đánh dấu xác minh
        mvc.perform(patch("/api/v1/admin/bookings/reprints/" + firstAlertId + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"note":"staff self verify"}
                                """))
                .andExpect(status().isForbidden());

        mvc.perform(patch("/api/v1/admin/bookings/reprints/" + firstAlertId + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"note":"Đã gọi xác minh khách hàng An"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verified").value(true))
                .andExpect(jsonPath("$.data.verifyNote").value("Đã gọi xác minh khách hàng An"));
    }

    @Test
    void enforcesSingleUsePerSeatQrCheckinAndBlocksReuse() throws Exception {
        // Vé ONLINE 6001 (F5, F6) chưa collect vẫn được soát QR vào rạp theo từng ghế
        mvc.perform(get("/api/v1/staff/bookings/checkin/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("code", "VE-20261125-01-F5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookingCode").value("VE-20261125-01"))
                .andExpect(jsonPath("$.data.scannedSeatCode").value("F5"))
                .andExpect(jsonPath("$.data.alreadyUsed").value(false))
                .andExpect(jsonPath("$.data.seats", hasSize(2)));

        // Xác nhận soát ghế F5
        mvc.perform(post("/api/v1/staff/bookings/checkin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"bookingCode":"VE-20261125-01","seatCodes":["F5"]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.checkedInSeats", contains("F5")))
                .andExpect(jsonPath("$.data.totalCheckedInSeats").value(1));

        // Quét lại QR ghế F5 lần 2 -> lookup báo alreadyUsed=true & POST /checkin chặn 409
        mvc.perform(get("/api/v1/staff/bookings/checkin/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("code", "VE-20261125-01-F5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.alreadyUsed").value(true));

        mvc.perform(post("/api/v1/staff/bookings/checkin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"bookingCode":"VE-20261125-01","seatCodes":["F5"]}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("TICKET_SEAT_ALREADY_CHECKED_IN"))
                .andExpect(jsonPath("$.message", containsString("F5")))
                .andExpect(jsonPath("$.message", containsString("Minh Anh")));

        // Ghế F6 cùng đơn vẫn soát vào rạp bình thường; nhưng gửi cả ["F6", "F5"] nếu 1 ghế lỗi thì rollback sạch
        mvc.perform(post("/api/v1/staff/bookings/checkin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"bookingCode":"VE-20261125-01","seatCodes":["F6"]}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalCheckedInSeats").value(2));

        // Kiểm tra seatCodes có phần tử null -> 400 VALIDATION_ERROR (không NPE thành 400 INVALID_REQUEST)
        mvc.perform(post("/api/v1/staff/bookings/checkin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"bookingCode":"VE-20261125-02","seatCodes":[null]}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        // Kiểm tra rollback nguyên tử khi soát nhiều ghế mà có ghế đã bị soát (đưa F5 về đã soát, giữ D4 hoặc test trực tiếp trên 6001)
        jdbc.update("update ghe_suat_chieu set soat_ve_luc = null, soat_ve_boi_id = null where dat_ve_id = 6001 and ghe_id = 5001");
        mvc.perform(post("/api/v1/staff/bookings/checkin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"bookingCode":"VE-20261125-01","seatCodes":["F5","F6"]}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("TICKET_SEAT_ALREADY_CHECKED_IN"));
        LocalDateTime f5AfterFailedBatch = jdbc.queryForObject(
                "select soat_ve_luc from ghe_suat_chieu where dat_ve_id = 6001 and ghe_id = 5001",
                LocalDateTime.class);
        assertThat(f5AfterFailedBatch).isNull();
        // Soát lại F5 đơn lẻ để đưa đơn 6001 về trạng thái đã dùng hết cả 2 ghế cho assertion dưới
        mvc.perform(post("/api/v1/staff/bookings/checkin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"bookingCode":"VE-20261125-01","seatCodes":["F5"]}
                                """))
                .andExpect(status().isOk());

        // Quét QR cả đơn lúc này báo alreadyUsed=true
        mvc.perform(get("/api/v1/staff/bookings/checkin/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("code", "VE-20261125-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.alreadyUsed").value(true));

        // Vé hết hạn -> lookup báo expired=true, POST checkin trả 409 BOOKING_EXPIRED
        mvc.perform(get("/api/v1/staff/bookings/checkin/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("code", "VE-20261124-09-F5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.expired").value(true));

        mvc.perform(post("/api/v1/staff/bookings/checkin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"bookingCode":"VE-20261124-09","seatCodes":["F5"]}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("BOOKING_EXPIRED"));

        // Rạp khác & Admin/Customer đều bị chặn đúng RBAC cho các endpoint mới
        mvc.perform(get("/api/v1/staff/bookings/checkin/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("code", "VE-HCM-01-A1"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("QR_CODE_INVALID"));

        mvc.perform(post("/api/v1/staff/bookings/checkin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"bookingCode":"VE-HCM-01","seatCodes":["A1"]}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("BOOKING_NOT_FOUND"));

        mvc.perform(post("/api/v1/staff/bookings/VE-HCM-01/reprint-pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reasonCode":"KET_GIAY"}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("BOOKING_NOT_FOUND"));

        mvc.perform(post("/api/v1/staff/bookings/checkin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"bookingCode":"VE-20261125-02","seatCodes":["D4"]}
                                """))
                .andExpect(status().isForbidden());

        mvc.perform(get("/api/v1/staff/bookings/checkin/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .param("code", "VE-20261125-02"))
                .andExpect(status().isForbidden());

        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-02/reprint-pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reasonCode":"KET_GIAY"}
                                """))
                .andExpect(status().isForbidden());

        mvc.perform(get("/api/v1/staff/bookings/checkin/lookup")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .param("code", "VE-20261125-02"))
                .andExpect(status().isForbidden());

        mvc.perform(post("/api/v1/staff/bookings/checkin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"bookingCode":"VE-20261125-02","seatCodes":["D4"]}
                                """))
                .andExpect(status().isForbidden());

        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-02/reprint-pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reasonCode":"KET_GIAY"}
                                """))
                .andExpect(status().isForbidden());

        mvc.perform(get("/api/v1/admin/bookings/reprints")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void escapesLikeWildcardsAndAcceptsCaseInsensitiveStatusFilter() throws Exception {
        mvc.perform(get("/api/v1/staff/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("keyword", "%"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookings.content", hasSize(0)));

        mvc.perform(get("/api/v1/staff/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("status", "pending"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookings.content", hasSize(2)));

        mvc.perform(get("/api/v1/staff/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token)
                        .param("status", "invalid_status"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"));
    }

    @Test
    void enforcesAuthenticationAndStaffOrAdminRole() throws Exception {
        mvc.perform(get("/api/v1/staff/bookings"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mvc.perform(get("/api/v1/staff/bookings")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));
    }

    @Test
    void adminCanViewDetailAcrossCinemasWithoutQrSource() throws Exception {
        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookingCode").value("VE-20261125-01"));

        mvc.perform(get("/api/v1/staff/bookings/VE-HCM-01")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookingCode").value("VE-HCM-01"));
    }

    @Test
    void adminIsForbiddenFromQrLookup() throws Exception {
        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .param("source", "QR"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .param("source", "qr"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));
    }

    @Test
    void adminIsForbiddenFromCollectBookingAndDoesNotMutateDatabase() throws Exception {
        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/collect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        LocalDateTime collectedAfterAdminCollectAttempt = jdbc.queryForObject(
                "select nhan_ve_luc from dat_ve where id = 6001", LocalDateTime.class);
        assertThat(collectedAfterAdminCollectAttempt).isNull();
    }

    @Test
    void adminIsForbiddenFromExportBookingPdf() throws Exception {
        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));
    }

    @Test
    void customerIsForbiddenFromDetailQrCollectAndPdf() throws Exception {
        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .param("source", "QR"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/collect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        LocalDateTime collectedAfterCustomerCollectAttempt = jdbc.queryForObject(
                "select nhan_ve_luc from dat_ve where id = 6001", LocalDateTime.class);
        assertThat(collectedAfterCustomerCollectAttempt).isNull();

        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));
    }

    @Test
    void staffWithoutAssignedCinemaIsForbiddenFromCounterEndpoints() throws Exception {
        User unassignedUser = new User();
        unassignedUser.setId(105L);
        unassignedUser.setUsername("staff_no_rap");
        unassignedUser.setPassword("hashed");
        unassignedUser.setFullName("Nhân Viên Chưa Gán Rạp");
        unassignedUser.setEmail("staff-norap@example.test");
        unassignedUser.setRole(Role.NHAN_VIEN);
        unassignedUser.setCinemaId(null);
        unassignedUser.setStatus(RecordStatus.ACTIVE.getCode());
        CustomUserDetails unassignedStaff = new CustomUserDetails(unassignedUser);

        mvc.perform(get("/api/v1/staff/bookings").with(user(unassignedStaff)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01").with(user(unassignedStaff)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        mvc.perform(post("/api/v1/staff/bookings/VE-20261125-01/collect").with(user(unassignedStaff)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));

        mvc.perform(get("/api/v1/staff/bookings/VE-20261125-01/pdf").with(user(unassignedStaff)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));
    }

    @Test
    void staffCannotCollectOrExportPdfForOtherCinema() throws Exception {
        mvc.perform(post("/api/v1/staff/bookings/VE-HCM-01/collect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("BOOKING_NOT_FOUND"));

        LocalDateTime collectedHcmAfterCrossCinemaAttempt = jdbc.queryForObject(
                "select nhan_ve_luc from dat_ve where id = 6006", LocalDateTime.class);
        assertThat(collectedHcmAfterCrossCinemaAttempt).isNull();

        mvc.perform(get("/api/v1/staff/bookings/VE-HCM-01/pdf")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + staffCinema1Token))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("BOOKING_NOT_FOUND"));
    }

    private String tokenFor(long userId) {
        return tokens.generateAccessToken(users.findById(userId).orElseThrow());
    }
}
