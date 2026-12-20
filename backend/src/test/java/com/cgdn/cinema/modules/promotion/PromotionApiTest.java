package com.cgdn.cinema.modules.promotion;

import com.cgdn.cinema.common.constants.AppConstants;
import com.google.firebase.auth.FirebaseAuth;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.stream.IntStream;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * 6.6 Khách xem khuyến mãi (public): chỉ hiện khuyến mãi trang_thai = 1 và bat_dau <= bây giờ <= ket_thuc,
 * sắp bat_dau giảm dần rồi id giảm dần. DB H2 riêng của lớp này: mỗi test xóa hết khuyến mãi rồi tự thêm id 900+.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:promotion_api_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1",
        "spring.jpa.open-in-view=false",
        "spring.jpa.properties.hibernate.query.fail_on_pagination_over_collection_fetch=true"
})
@ActiveProfiles("test")
@AutoConfigureMockMvc
class PromotionApiTest {
    @MockitoBean FirebaseAuth firebaseAuth;
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;

    private LocalDateTime now;

    @BeforeEach
    void clearPromotions() {
        // Lấy giờ sau khi context đã khởi động; làm tròn giây như DATETIME của MySQL
        now = LocalDateTime.now(AppConstants.ZONE).truncatedTo(ChronoUnit.SECONDS);
        jdbc.update("DELETE FROM khuyen_mai_thu");
        jdbc.update("DELETE FROM khuyen_mai");
    }

    /** Khuyến mãi mã KM{id}, giảm 20%, không tự động áp dụng; days trống là mọi thứ. */
    private void insert(long id, LocalDateTime start, LocalDateTime end, int status, int... days) {
        jdbc.update("""
                INSERT INTO khuyen_mai (id, ma, tieu_de, noi_dung, hinh_anh_url, loai_giam, muc_giam,
                    bat_dau, ket_thuc, tu_dong_ap_dung, trang_thai)
                VALUES (?, ?, ?, ?, ?, 'PHAN_TRAM', 20, ?, ?, FALSE, ?)
                """, id, "KM" + id, "Khuyến mãi " + id, "Nội dung khuyến mãi " + id,
                "https://example.com/km/" + id + ".jpg", start, end, status);
        for (int day : days) {
            jdbc.update("INSERT INTO khuyen_mai_thu (khuyen_mai_id, thu_trong_tuan) VALUES (?, ?)", id, day);
        }
    }

    /** 901 đã xóa, 902 sắp diễn ra, 903 đã kết thúc, 904 bắt đầu sau 1 phút, 905 kết thúc 1 phút trước. */
    private void insertHiddenPromotions() {
        insert(901, now.minusDays(1), now.plusDays(1), 2);
        insert(902, now.plusDays(1), now.plusDays(2), 1);
        insert(903, now.minusDays(2), now.minusDays(1), 1);
        insert(904, now.plusMinutes(1), now.plusDays(1), 1);
        insert(905, now.minusDays(1), now.minusMinutes(1), 1);
    }

    @Test
    void listShowsOnlyActivePromotionsRunningNow() throws Exception {
        insertHiddenPromotions();
        insert(900, now.minusDays(1), now.plusDays(1), 1);
        mvc.perform(get("/api/v1/promotions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.message").value("Thành công"))
                .andExpect(jsonPath("$.data[*].id", contains(900)));
    }

    @Test
    void listIsEmptyArrayWhenNothingIsVisible() throws Exception {
        insertHiddenPromotions();
        mvc.perform(get("/api/v1/promotions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    @Test
    void listOrdersByStartTimeDescendingThenIdDescending() throws Exception {
        LocalDateTime sameStart = now.minusDays(1);
        insert(900, now.minusDays(3), now.plusDays(1), 1);
        insert(901, sameStart, now.plusDays(1), 1);
        insert(902, sameStart, now.plusDays(1), 1);
        insert(903, now.minusDays(2), now.plusDays(1), 1);
        mvc.perform(get("/api/v1/promotions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].id", contains(902, 901, 903, 900)));
    }

    @Test
    void listAndDetailReturnEveryField() throws Exception {
        LocalDateTime start = now.minusDays(1).withHour(8).withMinute(30).withSecond(15);
        LocalDateTime end = now.plusDays(1).withHour(22).withMinute(45).withSecond(30);
        insert(900, start, end, 1, 7, 5, 6); // thêm thứ lộn xộn: 7, 5, 6
        // Tự động áp dụng: không có mã, mọi thứ; bắt đầu sớm hơn nên đứng sau 900
        insert(901, start.minusHours(1), end, 1);
        jdbc.update("UPDATE khuyen_mai SET ma = NULL, tu_dong_ap_dung = TRUE, loai_giam = 'SO_TIEN',"
                + " muc_giam = 15000 WHERE id = 901");

        // Cùng một PromotionResponse ở danh sách và chi tiết
        for (String[] view : new String[][]{{"/api/v1/promotions", "$.data[0]"}, {"/api/v1/promotions/900", "$.data"}}) {
            String p = view[1];
            mvc.perform(get(view[0]))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(200))
                    .andExpect(jsonPath("$.message").value("Thành công"))
                    .andExpect(jsonPath(p + ".id").value(900))
                    .andExpect(jsonPath(p + ".title").value("Khuyến mãi 900"))
                    .andExpect(jsonPath(p + ".content").value("Nội dung khuyến mãi 900"))
                    .andExpect(jsonPath(p + ".imageUrl").value("https://example.com/km/900.jpg"))
                    .andExpect(jsonPath(p + ".code").value("KM900"))
                    .andExpect(jsonPath(p + ".autoApplied").value(false))
                    .andExpect(jsonPath(p + ".discountType").value("PHAN_TRAM"))
                    .andExpect(jsonPath(p + ".discountValue", is(20))) // matcher giữ kiểu: 20.0 sẽ trượt
                    .andExpect(jsonPath(p + ".startTime").value(start.toString())) // yyyy-MM-ddTHH:mm:ss
                    .andExpect(jsonPath(p + ".endTime").value(end.toString()))
                    .andExpect(jsonPath(p + ".daysOfWeek", contains(5, 6, 7)));
        }
        for (String[] view : new String[][]{{"/api/v1/promotions", "$.data[1]"}, {"/api/v1/promotions/901", "$.data"}}) {
            String p = view[1];
            mvc.perform(get(view[0]))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath(p + ".id").value(901))
                    .andExpect(jsonPath(p + ".code", nullValue())) // có khóa code, giá trị null
                    .andExpect(jsonPath(p + ".autoApplied").value(true))
                    .andExpect(jsonPath(p + ".discountType").value("SO_TIEN"))
                    .andExpect(jsonPath(p + ".discountValue", is(15000)))
                    .andExpect(jsonPath(p + ".daysOfWeek", hasSize(0)));
        }
    }

    @Test
    void weekdayRestrictedPromotionIsListedOnOtherDaysToo() throws Exception {
        // Áp dụng mọi thứ trừ hôm nay vẫn hiện; daysOfWeek chỉ để khách biết
        int today = now.getDayOfWeek().getValue();
        int[] otherDays = IntStream.rangeClosed(1, 7).filter(day -> day != today).toArray();
        Integer[] expectedDays = IntStream.of(otherDays).boxed().toArray(Integer[]::new);
        insert(900, now.minusDays(1), now.plusDays(1), 1, otherDays);
        mvc.perform(get("/api/v1/promotions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].id", contains(900)))
                .andExpect(jsonPath("$.data[0].daysOfWeek", contains(expectedDays)));
        mvc.perform(get("/api/v1/promotions/900"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.daysOfWeek", contains(expectedDays)));
    }

    @ParameterizedTest
    @ValueSource(longs = {999_999, 901, 902, 903, 904, 905})
    void detailOfMissingDeletedUpcomingOrEndedPromotionIsNotFound(long id) throws Exception {
        insertHiddenPromotions();
        mvc.perform(get("/api/v1/promotions/{id}", id))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(404))
                .andExpect(jsonPath("$.errorCode").value("PROMOTION_NOT_FOUND"))
                .andExpect(jsonPath("$.message").value("Không tìm thấy chương trình khuyến mãi"))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    void nonNumericIdIsBadRequest() throws Exception {
        mvc.perform(get("/api/v1/promotions/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400))
                .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"))
                .andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"));
    }

    @Test
    void anonymousAndInvalidTokenRequestsAreAllowed() throws Exception {
        insert(900, now.minusDays(1), now.plusDays(1), 1);
        for (String url : new String[]{"/api/v1/promotions", "/api/v1/promotions/900"}) {
            mvc.perform(get(url)).andExpect(status().isOk());
            mvc.perform(get(url).header(HttpHeaders.AUTHORIZATION, "Bearer not-a-jwt"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.code").value(200));
        }
    }
}
