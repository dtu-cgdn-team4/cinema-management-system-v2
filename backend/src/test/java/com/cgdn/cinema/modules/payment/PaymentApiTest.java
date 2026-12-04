package com.cgdn.cinema.modules.payment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.http.HttpHeaders.AUTHORIZATION;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.TreeMap;
import java.util.stream.Collectors;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.infrastructure.payment.PayPalClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.firebase.auth.FirebaseAuth;
import jakarta.mail.MessagingException;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Thanh toán đơn online (6.2.1.3a) trên db/test-seed. Ghế giữ ghi thẳng vào ghe_suat_chieu (không qua RabbitMQ).
 * PayPal và SMTP giả lập; VNPAY dùng khóa ký test trong application.yml của test.
 */
@SpringBootTest(properties = "app.mail.from=ve@cinema.test")
@AutoConfigureMockMvc
@ActiveProfiles("testdata")
class PaymentApiTest {

    private static final String VNPAY_SECRET = "test-hash-secret";

    @MockitoBean
    private FirebaseAuth firebaseAuth;

    @MockitoBean
    private PayPalClient payPalClient;

    @MockitoBean
    private JavaMailSender mailSender;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper json;

    @Autowired
    private JdbcTemplate jdbc;

    private long showtimeId;
    private long price;
    private int initialPoints;
    private final Map<String, Long> seatIds = new HashMap<>();
    private final Map<Long, String> tokens = new HashMap<>();

    @BeforeEach
    void pickShowtime() throws Exception {
        JsonNode showtimes = data(mvc.perform(get("/api/v1/movies/1/showtimes")));
        showtimeId = showtimes.get(showtimes.size() - 1).get("id").asLong();
        JsonNode seatMap = data(mvc.perform(get("/api/v1/showtimes/" + showtimeId + "/seats")));
        price = seatMap.get("prices").get("THUONG").asLong();
        seatMap.get("rows").forEach(row -> row.get("seats")
                .forEach(seat -> seatIds.put(seat.get("label").asText(), seat.get("id").asLong())));
        initialPoints = points();
        when(mailSender.createMimeMessage()).thenAnswer(call -> new MimeMessage(Session.getInstance(new Properties())));
    }

    @AfterEach
    void cleanUp() {
        List<Long> bookings = jdbc.queryForList("select dat_ve_id from thanh_toan"
                + " where nguoi_dung_id is not null and dat_ve_id is not null", Long.class);
        jdbc.update("delete from thanh_toan where nguoi_dung_id is not null");
        jdbc.update("delete from ghe_suat_chieu where trang_thai_ghe = 'DANG_GIU'");
        for (Long booking : bookings) {
            jdbc.update("delete from lich_su_diem where dat_ve_id = ?", booking);
            jdbc.update("delete from ghe_suat_chieu where dat_ve_id = ?", booking);
            jdbc.update("delete from dat_ve where id = ?", booking);
        }
        jdbc.update("update nguoi_dung set diem_tich_luy = ? where id = 1", initialPoints);
    }

    @Test
    void payPalOrderBecomesABookingOnlyAfterCapture() throws Exception {
        holdSeats(1, "C04", "C05");
        when(payPalClient.createOrder(2 * price))
                .thenReturn(new PayPalClient.Order("ORDER1", "https://paypal/checkoutnow?token=ORDER1"));

        JsonNode created = data(pay(1, "PAYPAL"));

        assertThat(created.get("paymentUrl").asText()).isEqualTo("https://paypal/checkoutnow?token=ORDER1");
        assertThat(created.get("amount").asLong()).isEqualTo(2 * price);
        assertThat(jdbc.queryForMap("select trang_thai_thanh_toan, dat_ve_id, tong_tien from thanh_toan"
                + " where ma_giao_dich = 'ORDER1'"))
                .containsEntry("trang_thai_thanh_toan", "CHO_THANH_TOAN")
                .containsEntry("dat_ve_id", null);
        assertThat(seatStatuses()).containsOnly("DANG_GIU");

        when(payPalClient.capture("ORDER1")).thenReturn(true);
        JsonNode result = data(capture(1, "ORDER1"));

        assertThat(result.get("status").asText()).isEqualTo("THANH_CONG");
        String code = result.get("bookingCode").asText();
        Map<String, Object> booking = jdbc.queryForMap("select * from dat_ve where ma_dat_ve = ?", code);
        assertThat(booking)
                .containsEntry("kenh", "ONLINE")
                .containsEntry("nguoi_dung_id", 1L)
                .containsEntry("ten_nguoi_nhan", "Nguyễn Văn An")
                .containsEntry("sdt_nguoi_nhan", "0900000001")
                .containsEntry("email_nguoi_nhan", "khach1@example.com")
                .containsEntry("trang_thai_dat_ve", "DA_THANH_TOAN");
        assertThat(((Number) booking.get("thanh_tien")).longValue()).isEqualTo(2 * price);
        assertThat(jdbc.queryForList("select dat_ve_id from ghe_suat_chieu"
                + " where suat_chieu_id = ? and nguoi_dung_id = 1", Long.class, showtimeId)).containsOnly((Long) booking.get("id")).hasSize(2);
        assertThat(seatStatuses()).containsOnly("DA_THANH_TOAN");
        long earned = 2 * price / AppConstants.VND_PER_POINT;
        assertThat(points()).isEqualTo(initialPoints + earned);
        assertThat(jdbc.queryForMap("select so_diem, loai from lich_su_diem where dat_ve_id = ?", booking.get("id")))
                .containsEntry("so_diem", (int) earned)
                .containsEntry("loai", "CONG");
        // Email gửi @Async: email của test trước có thể tới muộn, nên chỉ kiểm tra có email của đơn này
        verify(mailSender, timeout(5000)).send(argThat((MimeMessage message) -> subject(message).contains(code)));

        // Frontend gọi lại (tải lại trang): trả đơn cũ, không capture và không cộng điểm lần hai
        assertThat(data(capture(1, "ORDER1")).get("bookingCode").asText()).isEqualTo(code);
        verify(payPalClient, times(1)).capture("ORDER1");
        assertThat(points()).isEqualTo(initialPoints + earned);
        expectError(capture(2, "ORDER1"), 404, ErrorCode.PAYMENT_NOT_FOUND);
    }

    /** Màn "Đặt vé thành công" (6.2.1.4) mở chi tiết vé bằng mã đơn trong kết quả thanh toán. */
    @Test
    void paidBookingOpensOnTheTicketInfoScreenAfterAFailedRetry() throws Exception {
        holdSeats(1, "C04", "C05");
        Map<String, String> failed = callback(queryParams(data(pay(1, "VNPAY")).get("paymentUrl").asText()), "24");
        data(mvc.perform(withParams(get("/api/v1/payments/vnpay/return"), failed)));
        when(payPalClient.createOrder(2 * price)).thenReturn(new PayPalClient.Order("ORDER3", "https://paypal/y"));
        data(pay(1, "PAYPAL"));
        when(payPalClient.capture("ORDER3")).thenReturn(true);
        String code = data(capture(1, "ORDER3")).get("bookingCode").asText();

        JsonNode ticket = data(mvc.perform(get("/api/me/bookings/" + code).header(AUTHORIZATION, bearer(1))));

        assertThat(ticket.get("bookingCode").asText()).isEqualTo(code);
        assertThat(ticket.get("channel").asText()).isEqualTo("ONLINE");
        assertThat(ticket.get("bookingStatus").asText()).isEqualTo("DA_THANH_TOAN");
        JsonNode movie = ticket.get("movie");
        assertThat(movie.get("id").asLong()).isEqualTo(1);
        assertThat(movie.get("title").asText()).isNotBlank();
        assertThat(ticket.get("cinema").get("name").asText()).isNotBlank();
        assertThat(ticket.get("room").get("name").asText()).isNotBlank();
        JsonNode showtime = ticket.get("showtime");
        assertThat(showtime.get("id").asLong()).isEqualTo(showtimeId);
        assertThat(LocalDateTime.parse(showtime.get("endsAt").asText()))
                .isEqualTo(LocalDateTime.parse(showtime.get("startsAt").asText())
                        .plusMinutes(movie.get("durationMinutes").asInt()));
        assertThat(ticket.get("seats").findValuesAsText("rowName")).containsExactly("C", "C");
        assertThat(ticket.get("seats").findValues("number")).extracting(JsonNode::asInt).containsExactly(4, 5);
        assertThat(ticket.get("seats").findValues("price")).extracting(JsonNode::asLong).containsOnly(price);
        assertThat(ticket.get("totalAmount").asLong()).isEqualTo(2 * price);
        JsonNode recipient = ticket.get("recipient");
        assertThat(recipient.get("name").asText()).isEqualTo("Nguyễn Văn An");
        assertThat(recipient.get("email").asText()).isEqualTo("khach1@example.com");
        assertThat(recipient.get("phoneNumber").asText()).isEqualTo("0900000001");
        // Lần VNPAY thất bại không thuộc đơn nên không hiện
        assertThat(ticket.get("payments")).hasSize(1);
        JsonNode payment = ticket.get("payments").get(0);
        assertThat(payment.get("method").asText()).isEqualTo("PAYPAL");
        assertThat(payment.get("status").asText()).isEqualTo("THANH_CONG");
        assertThat(payment.get("amount").asLong()).isEqualTo(2 * price);
        assertThat(payment.get("occurredAt").asText()).isNotBlank();

        mvc.perform(get("/api/me/bookings/" + code).header(AUTHORIZATION, bearer(2))).andExpect(status().isNotFound());
    }

    @Test
    void expiredHoldIsNotCapturedSoTheCustomerIsNotCharged() throws Exception {
        holdSeats(1, "C04");
        when(payPalClient.createOrder(price)).thenReturn(new PayPalClient.Order("ORDER2", "https://paypal/x"));
        data(pay(1, "PAYPAL"));
        jdbc.update("update ghe_suat_chieu set het_han_luc = ? where trang_thai_ghe = 'DANG_GIU'",
                LocalDateTime.now(AppConstants.ZONE).minusSeconds(1));

        expectError(capture(1, "ORDER2"), 409, ErrorCode.SEAT_HOLD_EXPIRED);
        verify(payPalClient, never()).capture(anyString());
        assertThat(seatStatuses()).doesNotContain("DA_THANH_TOAN");
    }

    @Test
    void payingNeedsAnActiveHold() throws Exception {
        expectError(pay(1, "PAYPAL"), 409, ErrorCode.SEAT_HOLD_EXPIRED);
        holdSeats(1, "C04");
        mvc.perform(post(paymentsUrl()).header(AUTHORIZATION, bearer(1))
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isBadRequest());
    }

    @Test
    void vnPayReturnCreatesTheBookingAndTheLaterIpnSeesItConfirmed() throws Exception {
        holdSeats(1, "C04", "C05");
        JsonNode created = data(pay(1, "VNPAY"));
        Map<String, String> sent = queryParams(created.get("paymentUrl").asText());
        assertThat(sent).containsEntry("vnp_Amount", String.valueOf(2 * price * 100));

        Map<String, String> callback = callback(sent, "00");
        JsonNode result = data(mvc.perform(withParams(get("/api/v1/payments/vnpay/return"), callback)));

        assertThat(result.get("status").asText()).isEqualTo("THANH_CONG");
        assertThat(result.get("bookingCode").asText()).startsWith("CG");
        assertThat(seatStatuses()).containsOnly("DA_THANH_TOAN");
        assertThat(ipn(callback)).isEqualTo("02");
        assertThat(points()).isEqualTo(initialPoints + 2 * price / AppConstants.VND_PER_POINT);
    }

    @Test
    void failedVnPayPaymentKeepsTheSeatsHeldForARetry() throws Exception {
        holdSeats(1, "C04");
        Map<String, String> callback = callback(queryParams(data(pay(1, "VNPAY")).get("paymentUrl").asText()), "24");

        assertThat(ipn(callback)).isEqualTo("00");

        assertThat(jdbc.queryForObject("select trang_thai_thanh_toan from thanh_toan where ma_giao_dich = ?",
                String.class, callback.get("vnp_TxnRef"))).isEqualTo("THAT_BAI");
        assertThat(seatStatuses()).containsOnly("DANG_GIU");
        assertThat(data(mvc.perform(withParams(get("/api/v1/payments/vnpay/return"), callback)))
                .get("status").asText()).isEqualTo("THAT_BAI");
        assertThat(points()).isEqualTo(initialPoints);
    }

    @Test
    void ipnRejectsForgedOrUnknownTransactions() throws Exception {
        holdSeats(1, "C04");
        Map<String, String> sent = queryParams(data(pay(1, "VNPAY")).get("paymentUrl").asText());

        Map<String, String> forged = callback(sent, "00");
        forged.put("vnp_Amount", "100");
        assertThat(ipn(forged)).isEqualTo("97");

        Map<String, String> wrongAmount = new HashMap<>(sent);
        wrongAmount.put("vnp_Amount", "100");
        assertThat(ipn(callback(wrongAmount, "00"))).isEqualTo("04");

        Map<String, String> unknown = new HashMap<>(sent);
        unknown.put("vnp_TxnRef", "KHONG-CO");
        assertThat(ipn(callback(unknown, "00"))).isEqualTo("01");
        assertThat(seatStatuses()).containsOnly("DANG_GIU");
    }

    @Test
    void vnPayMoneyArrivingAfterTheSeatsWereReleasedNeedsReconciliation() throws Exception {
        holdSeats(1, "C04");
        Map<String, String> callback = callback(queryParams(data(pay(1, "VNPAY")).get("paymentUrl").asText()), "00");
        jdbc.update("delete from ghe_suat_chieu where trang_thai_ghe = 'DANG_GIU'");

        assertThat(ipn(callback)).isEqualTo("00");

        assertThat(jdbc.queryForMap("select trang_thai_thanh_toan, dat_ve_id from thanh_toan where ma_giao_dich = ?",
                callback.get("vnp_TxnRef")))
                .containsEntry("trang_thai_thanh_toan", "CAN_DOI_SOAT")
                .containsEntry("dat_ve_id", null);
    }

    /** Ghi thẳng ghế đang giữ, còn 10 phút. */
    private void holdSeats(long userId, String... labels) {
        for (String label : labels) {
            jdbc.update("insert into ghe_suat_chieu (suat_chieu_id, ghe_id, nguoi_dung_id, trang_thai_ghe, het_han_luc)"
                    + " values (?, ?, ?, 'DANG_GIU', ?)", showtimeId, seatIds.get(label), userId,
                    LocalDateTime.now(AppConstants.ZONE).plusMinutes(AppConstants.SEAT_HOLD_MINUTES));
        }
    }

    private static String subject(MimeMessage message) {
        try {
            return message.getSubject();
        } catch (MessagingException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private int points() {
        return jdbc.queryForObject("select diem_tich_luy from nguoi_dung where id = 1", Integer.class);
    }

    private List<String> seatStatuses() {
        return jdbc.queryForList("select trang_thai_ghe from ghe_suat_chieu"
                + " where suat_chieu_id = ? and nguoi_dung_id = 1", String.class, showtimeId);
    }

    private String paymentsUrl() {
        return "/api/v1/showtimes/" + showtimeId + "/payments";
    }

    private ResultActions pay(long userId, String method) throws Exception {
        return mvc.perform(post(paymentsUrl()).header(AUTHORIZATION, bearer(userId))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("method", method))));
    }

    private ResultActions capture(long userId, String orderId) throws Exception {
        return mvc.perform(post("/api/v1/payments/paypal/" + orderId + "/capture")
                .header(AUTHORIZATION, bearer(userId)));
    }

    private String ipn(Map<String, String> params) throws Exception {
        String body = mvc.perform(withParams(get("/api/v1/payments/vnpay/ipn"), params))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(body).get("RspCode").asText();
    }

    /** Tham số VNPAY gửi về sau khi khách thanh toán, ký bằng khóa test như VNPAY ký. */
    private static Map<String, String> callback(Map<String, String> sent, String responseCode) {
        Map<String, String> params = new TreeMap<>();
        params.put("vnp_TmnCode", sent.get("vnp_TmnCode"));
        params.put("vnp_Amount", sent.get("vnp_Amount"));
        params.put("vnp_TxnRef", sent.get("vnp_TxnRef"));
        params.put("vnp_OrderInfo", sent.get("vnp_OrderInfo"));
        params.put("vnp_BankCode", "NCB");
        params.put("vnp_TransactionNo", "14000000");
        params.put("vnp_PayDate", "20261204100500");
        params.put("vnp_ResponseCode", responseCode);
        params.put("vnp_TransactionStatus", responseCode.equals("00") ? "00" : "02");
        String data = params.entrySet().stream()
                .map(p -> p.getKey() + "=" + URLEncoder.encode(p.getValue(), StandardCharsets.UTF_8))
                .collect(Collectors.joining("&"));
        params.put("vnp_SecureHashType", "HmacSHA512");
        params.put("vnp_SecureHash", hmac(data));
        return params;
    }

    private static Map<String, String> queryParams(String url) {
        Map<String, String> params = new HashMap<>();
        for (String pair : URI.create(url).getRawQuery().split("&")) {
            String[] parts = pair.split("=", 2);
            params.put(parts[0], URLDecoder.decode(parts[1], StandardCharsets.UTF_8));
        }
        return params;
    }

    private static MockHttpServletRequestBuilder withParams(MockHttpServletRequestBuilder request,
                                                            Map<String, String> params) {
        params.forEach(request::param);
        return request;
    }

    private static String hmac(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(VNPAY_SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    /** Đăng nhập khach{userId} trong db/test-seed (mật khẩu 123456). */
    private String bearer(long userId) throws Exception {
        String token = tokens.get(userId);
        if (token == null) {
            String login = json.writeValueAsString(Map.of("username", "khach" + userId, "password", "123456"));
            token = data(mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(login)))
                    .get("accessToken").asText();
            tokens.put(userId, token);
        }
        return "Bearer " + token;
    }

    private JsonNode data(ResultActions result) throws Exception {
        String body = result.andExpect(status().isOk()).andReturn().getResponse()
                .getContentAsString(StandardCharsets.UTF_8);
        return json.readTree(body).get("data");
    }

    private void expectError(ResultActions result, int httpStatus, ErrorCode error) throws Exception {
        String body = result.andExpect(status().is(httpStatus)).andReturn().getResponse()
                .getContentAsString(StandardCharsets.UTF_8);
        assertThat(json.readTree(body).get("message").asText()).isEqualTo(error.getMessage());
    }
}
