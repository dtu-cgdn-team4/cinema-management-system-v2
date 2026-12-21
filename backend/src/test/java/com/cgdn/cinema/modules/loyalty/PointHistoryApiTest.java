package com.cgdn.cinema.modules.loyalty;

import com.cgdn.cinema.modules.user.repository.UserRepository;
import com.cgdn.cinema.security.JwtTokenProvider;
import com.google.firebase.auth.FirebaseAuth;
import java.time.LocalDateTime;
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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 6.4.3 Thành viên xem lịch sử cộng điểm, sử dụng điểm trong khoảng ngày; dữ liệu rollback sau mỗi test. */
@SpringBootTest
@ActiveProfiles("testdata")
@AutoConfigureMockMvc
@Transactional
class PointHistoryApiTest {

    private static final String URL = "/api/v1/account/me/point-histories";

    @MockitoBean FirebaseAuth firebaseAuth;
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired JwtTokenProvider tokens;

    /** Khoảng ngày xét là 05/12 đến 10/12: 901, 902 nằm đúng hai mép, 903, 904 lệch ra ngoài 1 giây. */
    @BeforeEach
    void insertHistories() {
        insert(901, 1, 1, 13, "CONG", "2026-12-05T00:00:00");
        insert(902, 1, 2, 5, "CONG", "2026-12-10T23:59:59");
        insert(903, 1, 1, 7, "CONG", "2026-12-04T23:59:59");
        insert(904, 1, 1, 8, "CONG", "2026-12-11T00:00:00");
        insert(905, 1, 3, -9, "DOI", "2026-12-07T10:30:15");
        insert(906, 2, 1, 6, "CONG", "2026-12-07T09:00:00");
        insert(907, 1, 4, 4, "CONG", "2026-12-10T23:59:59");
    }

    /** Một biến động điểm kèm đơn của nó, id đơn trùng id biến động. */
    private void insert(long id, long userId, long movieId, int points, String type, String createdAt) {
        jdbc.update("""
                insert into dat_ve (id, ma_dat_ve, nguoi_dung_id, suat_chieu_id, kenh, ten_nguoi_nhan, sdt_nguoi_nhan,
                                    email_nguoi_nhan, tong_tien, tien_giam, thanh_tien, trang_thai_dat_ve, thanh_toan_luc)
                values (?, ?, ?, (select min(id) from suat_chieu where phim_id = ?), 'ONLINE', 'Khách', '0900000001',
                        'khach@example.com', 130000, 0, 130000, 'DA_THANH_TOAN', ?)
                """, id, "POINT-" + id, userId, movieId, LocalDateTime.parse(createdAt));
        jdbc.update("insert into lich_su_diem (id, nguoi_dung_id, dat_ve_id, so_diem, loai, ngay_tao)"
                + " values (?, ?, ?, ?, ?, ?)", id, userId, id, points, type, LocalDateTime.parse(createdAt));
    }

    private ResultActions histories(String query) throws Exception {
        String token = tokens.generateAccessToken(users.findById(1L).orElseThrow());
        return mvc.perform(get(URL + query).header(HttpHeaders.AUTHORIZATION, "Bearer " + token));
    }

    @Test
    void earnedListHasOnlyOwnRowsInsideTheDateRangeNewestFirst() throws Exception {
        histories("?type=CONG&fromDate=2026-12-05&toDate=2026-12-10")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data[*].id", contains(907, 902, 901)))
                .andExpect(jsonPath("$.data[2].createdAt").value("2026-12-05T00:00:00"))
                .andExpect(jsonPath("$.data[2].movieTitle").value("Dune: Hành Tinh Cát – Phần 2"))
                .andExpect(jsonPath("$.data[2].points").value(13));
    }

    @Test
    void usedListHasOnlyRedeemedPointsAsNegativeNumbers() throws Exception {
        histories("?type=DOI&fromDate=2026-12-05&toDate=2026-12-10")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].id", contains(905)))
                .andExpect(jsonPath("$.data[0].createdAt").value("2026-12-07T10:30:15"))
                .andExpect(jsonPath("$.data[0].movieTitle").value("Quật Mộ Trùng Ma"))
                .andExpect(jsonPath("$.data[0].points").value(-9));
    }

    @Test
    void singleDayRangeCoversThatWholeDay() throws Exception {
        histories("?type=CONG&fromDate=2026-12-10&toDate=2026-12-10")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].id", contains(907, 902)));
    }

    @Test
    void historyStaysAfterTheMovieAndShowtimeAreSoftDeleted() throws Exception {
        jdbc.update("update phim set trang_thai = 2 where id = 1");
        jdbc.update("update suat_chieu set trang_thai = 2 where phim_id = 1");
        histories("?type=CONG&fromDate=2026-12-05&toDate=2026-12-05")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].movieTitle", contains("Dune: Hành Tinh Cát – Phần 2")));
    }

    @Test
    void emptyRangeReturnsAnEmptyArray() throws Exception {
        histories("?type=CONG&fromDate=2026-01-01&toDate=2026-01-31")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "?fromDate=2026-12-05&toDate=2026-12-10",
            "?type=CONG&toDate=2026-12-10",
            "?type=CONG&fromDate=2026-12-05",
            "?type=CONG&fromDate=&toDate=2026-12-10",
            "?type=KHAC&fromDate=2026-12-05&toDate=2026-12-10",
            "?type=CONG&fromDate=05/12/2026&toDate=2026-12-10",
            "?type=CONG&fromDate=2026-12-11&toDate=2026-12-10"
    })
    void missingOrInvalidParametersAreBadRequests(String query) throws Exception {
        histories(query)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST"))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    void anonymousRequestIsUnauthorized() throws Exception {
        mvc.perform(get(URL + "?type=CONG&fromDate=2026-12-05&toDate=2026-12-10"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));
    }
}
