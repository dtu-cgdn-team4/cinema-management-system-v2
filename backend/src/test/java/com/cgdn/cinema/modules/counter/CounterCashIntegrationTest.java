package com.cgdn.cinema.modules.counter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import java.util.List;
import java.util.concurrent.Future;
import java.util.concurrent.Executors;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.modules.booking.dto.request.SeatHoldRequest;
import com.cgdn.cinema.modules.booking.dto.response.BookingCheckoutResponse;
import com.cgdn.cinema.modules.booking.dto.response.SeatMapResponse;
import com.cgdn.cinema.modules.counter.controller.CounterBookingController.CashPaymentRequest;
import com.cgdn.cinema.modules.counter.controller.CounterBookingController.CashSale;
import com.cgdn.cinema.modules.counter.service.CounterBookingService;
import com.cgdn.cinema.modules.showtime.dto.response.ShowtimeResponse;
import com.cgdn.cinema.modules.showtime.service.ShowtimeService;
import com.cgdn.cinema.security.CustomUserDetails;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import com.google.firebase.auth.FirebaseAuth;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles({"testdata", "mq"})
class CounterCashIntegrationTest {

    @MockitoBean
    private FirebaseAuth firebaseAuth;

    @Autowired private JdbcTemplate jdbc;
    @Autowired private UserRepository users;
    @Autowired private ShowtimeService showtimes;
    @Autowired private CounterBookingService counter;
    @Autowired private MockMvc mvc;

    private User employee;
    private CustomUserDetails staff;
    private ShowtimeResponse showtime;
    private List<Long> seats;

    @BeforeEach
    void setUp() {
        showtime = showtimes.getUpcomingShowtimes(1L, 1L, null).get(0);
        jdbc.update("""
                insert into nguoi_dung (tai_khoan, mat_khau, ho_ten, email, so_dien_thoai,
                                        ngay_sinh, gioi_tinh, vai_tro, rap_id)
                values ('counter_test', 'unused', 'Nhân viên test', 'counter-test@example.test',
                        '0900999000', '1990-01-01', 'Nam', 'NHAN_VIEN', ?)
                """, showtime.cinemaId());
        employee = users.findByUsername("counter_test").orElseThrow();
        staff = new CustomUserDetails(employee);
        SeatMapResponse map = counter.seatMap(staff, showtime.id());
        seats = map.rows().stream().flatMap(row -> row.seats().stream())
                .filter(seat -> seat.status() == SeatMapResponse.Availability.AVAILABLE)
                .filter(seat -> seat.label().equals("C04") || seat.label().equals("C05"))
                .map(SeatMapResponse.Cell::id).toList();
        assertThat(seats).hasSize(2);
    }

    @AfterEach
    void cleanUp() {
        jdbc.update("delete from nguoi_dung where tai_khoan = 'counter_other'");
        if (employee == null) return;
        jdbc.update("delete from thanh_toan where dat_ve_id in (select id from dat_ve where nhan_vien_id = ?)", employee.getId());
        jdbc.update("delete from ghe_suat_chieu where dat_ve_id in (select id from dat_ve where nhan_vien_id = ?)", employee.getId());
        jdbc.update("delete from ghe_suat_chieu where nguoi_dung_id = ? and trang_thai_ghe = 'DANG_GIU'", employee.getId());
        jdbc.update("delete from dat_ve where nhan_vien_id = ?", employee.getId());
        jdbc.update("delete from nguoi_dung where id = ?", employee.getId());
    }

    @Test
    void employeeCanOnlyUseShowtimesAtAssignedCinema() {
        User otherCinema = employeeAtCinema(2L, "counter_other");
        assertThatThrownBy(() -> counter.seatMap(new CustomUserDetails(otherCinema), showtime.id()))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void holdsGoThroughExistingRabbitFlowAndCheckoutUsesServerPrices() {
        counter.hold(staff, showtime.id(), new SeatHoldRequest(2, seats));
        BookingCheckoutResponse checkout = counter.checkout(staff, showtime.id(), null);
        assertThat(checkout.seats()).extracting(BookingCheckoutResponse.Seat::seatId).containsExactlyElementsOf(seats);
        assertThat(checkout.totalAmount()).isEqualTo(checkout.seats().stream().mapToLong(BookingCheckoutResponse.Seat::price).sum());
        assertThat(jdbc.queryForObject("select count(*) from ghe_suat_chieu where nguoi_dung_id = ? and trang_thai_ghe = 'DANG_GIU'",
                Integer.class, employee.getId())).isEqualTo(2);
    }

    @Test
    void insufficientCashDoesNotCreateBookingAndCanBeRetriedWithEnoughCash() {
        counter.hold(staff, showtime.id(), new SeatHoldRequest(2, seats));
        long due = counter.checkout(staff, showtime.id(), null).payableAmount();
        CashPaymentRequest shortCash = new CashPaymentRequest(null, null, null, due - 1);
        assertThatThrownBy(() -> counter.payCash(staff, showtime.id(), "cash-short", shortCash))
                .isInstanceOf(BusinessException.class).hasMessageContaining("thiếu tiền");
        assertThat(jdbc.queryForObject("select count(*) from dat_ve where nhan_vien_id = ?", Integer.class, employee.getId())).isZero();

        CashSale sale = counter.payCash(staff, showtime.id(), "cash-ok", new CashPaymentRequest(null, null, null, due + 20_000));
        assertThat(sale.amountDue()).isEqualTo(due);
        assertThat(sale.changeAmount()).isEqualTo(20_000);
        assertThat(jdbc.queryForObject("select count(*) from dat_ve where nhan_vien_id = ? and kenh = 'TAI_QUAY'",
                Integer.class, employee.getId())).isEqualTo(1);
        assertThat(jdbc.queryForObject("select tien_khach_dua from thanh_toan where dat_ve_id = (select id from dat_ve where nhan_vien_id = ?)",
                Long.class, employee.getId())).isEqualTo(due + 20_000);
    }

    @Test
    void duplicateRequestReplaysTheSameSaleAndPdfEndpointCanPrintIt() throws Exception {
        counter.hold(staff, showtime.id(), new SeatHoldRequest(2, seats));
        long due = counter.checkout(staff, showtime.id(), null).payableAmount();
        CashPaymentRequest request = new CashPaymentRequest(null, null, null, due);
        CashSale first = counter.payCash(staff, showtime.id(), "cash-repeat", request);
        CashSale replay = counter.payCash(staff, showtime.id(), "cash-repeat",
                new CashPaymentRequest(null, null, null, due + 1_000));
        assertThat(replay).isEqualTo(first);
        assertThat(jdbc.queryForObject("select count(*) from dat_ve where nhan_vien_id = ?", Integer.class, employee.getId())).isEqualTo(1);
        mvc.perform(get("/api/v1/staff/bookings/" + first.bookingCode()).with(user(staff)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bookingCode").value(first.bookingCode()))
                .andExpect(jsonPath("$.data.channel").value("TAI_QUAY"));
        mvc.perform(get(first.pdfUrl()).with(user(staff)))
                .andExpect(status().isOk())
                .andExpect(result -> assertThat(result.getResponse().getContentAsByteArray())
                        .startsWith("%PDF-".getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
    }

    @Test
    void simultaneousRetriesCreateOnlyOneBooking() throws Exception {
        counter.hold(staff, showtime.id(), new SeatHoldRequest(2, seats));
        long due = counter.checkout(staff, showtime.id(), null).payableAmount();
        CashPaymentRequest request = new CashPaymentRequest(null, null, null, due);
        var executor = Executors.newFixedThreadPool(2);
        try {
            Future<CashSale> first = executor.submit(() -> counter.payCash(staff, showtime.id(), "cash-race", request));
            Future<CashSale> second = executor.submit(() -> counter.payCash(staff, showtime.id(), "cash-race", request));
            assertThat(first.get()).isEqualTo(second.get());
        } finally {
            executor.shutdownNow();
        }
        assertThat(jdbc.queryForObject("select count(*) from dat_ve where nhan_vien_id = ?", Integer.class, employee.getId())).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from thanh_toan where dat_ve_id in (select id from dat_ve where nhan_vien_id = ?)",
                Integer.class, employee.getId())).isEqualTo(1);
    }

    @Test
    void expiredHoldCannotBeChargedAndFailedBookingWriteRollsBack() {
        counter.hold(staff, showtime.id(), new SeatHoldRequest(2, seats));
        jdbc.update("update ghe_suat_chieu set het_han_luc = dateadd('SECOND', -1, current_timestamp)"
                + " where nguoi_dung_id = ? and trang_thai_ghe = 'DANG_GIU'", employee.getId());
        assertThatThrownBy(() -> counter.payCash(staff, showtime.id(), "cash-expired",
                new CashPaymentRequest(null, null, null, 1_000_000L)))
                .isInstanceOf(BusinessException.class);

        // A fresh hold followed by an invalid DB-bound recipient value fails before commit.
        counter.hold(staff, showtime.id(), new SeatHoldRequest(2, seats));
        long due = counter.checkout(staff, showtime.id(), null).payableAmount();
        assertThatThrownBy(() -> counter.payCash(staff, showtime.id(), "cash-rollback",
                new CashPaymentRequest(null, null, "x".repeat(256), due)))
                .isInstanceOf(RuntimeException.class);
        assertThat(jdbc.queryForObject("select count(*) from dat_ve where nhan_vien_id = ?", Integer.class, employee.getId())).isZero();
        assertThat(jdbc.queryForObject("select count(*) from ghe_suat_chieu where nguoi_dung_id = ? and trang_thai_ghe = 'DANG_GIU'",
                Integer.class, employee.getId())).isEqualTo(2);
    }

    @Test
    void lookupReturnsOnlyCustomerNameAndPhoneAndSoldSeatsCannotBeHeld() {
        User customer = users.findById(1L).orElseThrow();
        var found = counter.findCustomer(staff, customer.getPhoneNumber());
        assertThat(found).isNotNull();
        assertThat(found.id()).isEqualTo(customer.getId());
        assertThat(found.fullName()).isEqualTo(customer.getFullName());
        assertThat(found.phoneNumber()).isEqualTo(customer.getPhoneNumber());
        Long soldSeat = jdbc.queryForObject("select ghe_id from ghe_suat_chieu where suat_chieu_id = ? and trang_thai_ghe = 'DA_THANH_TOAN' limit 1",
                Long.class, showtime.id());
        assertThatThrownBy(() -> counter.hold(staff, showtime.id(), new SeatHoldRequest(1, List.of(soldSeat))))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void showtimeListingIsScopedToEmployeeCinema() {
        assertThat(counter.showtimes(staff, 1L, null)).allMatch(item -> item.cinemaId().equals(staff.getCinemaId()));
    }

    private User employeeAtCinema(Long cinemaId, String username) {
        jdbc.update("""
                insert into nguoi_dung (tai_khoan, mat_khau, ho_ten, email, so_dien_thoai,
                                        ngay_sinh, gioi_tinh, vai_tro, rap_id)
                values (?, 'unused', 'Nhân viên khác', ?, '0900999001', '1990-01-01', 'Nam', 'NHAN_VIEN', ?)
                """, username, username + "@example.test", cinemaId);
        return users.findByUsername(username).orElseThrow();
    }
}
