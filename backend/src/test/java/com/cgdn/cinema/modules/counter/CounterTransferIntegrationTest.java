package com.cgdn.cinema.modules.counter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cgdn.cinema.common.enums.PaymentStatus;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.modules.booking.dto.request.SeatHoldRequest;
import com.cgdn.cinema.modules.booking.dto.response.SeatMapResponse;
import com.cgdn.cinema.modules.counter.controller.CounterBookingController.TransferConfirmation;
import com.cgdn.cinema.modules.counter.service.CounterBookingService;
import com.cgdn.cinema.modules.counter.service.CounterTransferService;
import com.cgdn.cinema.modules.showtime.service.ShowtimeService;
import com.cgdn.cinema.modules.showtime.dto.response.ShowtimeResponse;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.modules.user.repository.UserRepository;
import com.cgdn.cinema.security.CustomUserDetails;
import com.google.firebase.auth.FirebaseAuth;
import com.lowagie.text.pdf.PdfReader;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.concurrent.Executors;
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

@SpringBootTest(properties = {"app.payment.transfer.bank=VCB", "app.payment.transfer.account=123456789"})
@AutoConfigureMockMvc
@ActiveProfiles({"testdata", "mq"})
class CounterTransferIntegrationTest {
    @MockitoBean private FirebaseAuth firebaseAuth;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private UserRepository users;
    @Autowired private ShowtimeService showtimes;
    @Autowired private CounterBookingService counter;
    @Autowired private CounterTransferService transfers;
    @Autowired private MockMvc mvc;
    @Autowired private Clock clock;

    private ShowtimeResponse show;
    private User employee;
    private CustomUserDetails staff;

    @BeforeEach
    void setup() {
        show = showtimes.getUpcomingShowtimes(1L, 1L, null).get(0);
        jdbc.update("""
                insert into nguoi_dung (tai_khoan, mat_khau, ho_ten, email, so_dien_thoai,
                                        ngay_sinh, gioi_tinh, vai_tro, rap_id)
                values ('transfer_test', 'unused', 'Nhân viên test', 'transfer-test@example.test',
                        '0900999002', '1990-01-01', 'Nam', 'NHAN_VIEN', ?)
                """, show.cinemaId());
        employee = users.findByUsername("transfer_test").orElseThrow();
        staff = new CustomUserDetails(employee);
    }

    private void holdSeats() {
        var seats = counter.seatMap(staff, show.id()).rows().stream().flatMap(row -> row.seats().stream())
                .filter(seat -> seat.status() == SeatMapResponse.Availability.AVAILABLE)
                .filter(seat -> seat.label().equals("C04") || seat.label().equals("C05"))
                .map(SeatMapResponse.Cell::id).toList();
        assertThat(seats).hasSize(2);
        counter.hold(staff, show.id(), new SeatHoldRequest(2, seats));
    }

    private CounterTransferService.TransferResult create() {
        holdSeats();
        return transfers.create(staff, show.id(), "transfer-1", null);
    }

    @Test
    void transferReplayAndPdf() throws Exception {
        var created = create();
        assertThat(created.qrUrl()).contains("vietqr.app", created.reference());
        assertThat(created.bank()).isEqualTo("VCB");
        assertThat(created.account()).isEqualTo("123456789");
        assertThat(transfers.status(staff, created.reference())).isEqualTo(created);
        mvc.perform(get("/api/v1/counter/transfer-payments/" + created.reference()).with(user(staff)))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select count(*) from dat_ve where nhan_vien_id = ?", Integer.class, employee.getId())).isZero();
        assertThatThrownBy(() -> transfers.create(staff, show.id(), "different-key", null))
                .isInstanceOf(BusinessException.class);
        assertThat(transfers.create(staff, show.id(), "transfer-1", null)).isEqualTo(created);
        var request = new TransferConfirmation(created.amount(), null, null);
        var paid = transfers.confirm(staff, created.reference(), request);
        assertThat(paid.status()).isEqualTo(PaymentStatus.THANH_CONG);
        assertThat(transfers.confirm(staff, created.reference(), request)).isEqualTo(paid);
        mvc.perform(get(paid.pdfUrl()).with(user(staff))).andExpect(status().isOk())
                .andExpect(result -> {
                    try (PdfReader pdf = new PdfReader(result.getResponse().getContentAsByteArray())) {
                        assertThat(pdf.getNumberOfPages()).isEqualTo(2);
                    }
                });
        mvc.perform(get("/api/v1/staff/bookings/" + paid.bookingCode()).with(user(staff)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.channel").value("TAI_QUAY"));
        mvc.perform(get(paid.pdfUrl()).with(user(staff)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("TICKET_REPRINT_REASON_REQUIRED"));
        assertThat(jdbc.queryForObject("select count(*) from dat_ve where nhan_vien_id = ?",
                Integer.class, employee.getId())).isEqualTo(1);
        jdbc.update("update nguoi_dung set rap_id = ? where id = ?", 2L, employee.getId());
        var otherCinemaStaff = new CustomUserDetails(users.findByUsername("transfer_test").orElseThrow());
        mvc.perform(get(paid.pdfUrl()).with(user(otherCinemaStaff))).andExpect(status().isNotFound());
    }

    @Test
    void expiredHoldCanBeReconciledAfterStatusRead() {
        var created = create();
        jdbc.update("update ghe_suat_chieu set het_han_luc = dateadd('SECOND', -1, current_timestamp) where nguoi_dung_id = ?",
                employee.getId());
        var expired = transfers.status(staff, created.reference());
        assertThat(expired.status()).isEqualTo(PaymentStatus.THAT_BAI);
        assertThat(expired.qrUrl()).isNull();
        var reconciled = transfers.confirm(staff, created.reference(), new TransferConfirmation(created.amount(), null, null));
        assertThat(reconciled.status()).isEqualTo(PaymentStatus.CAN_DOI_SOAT);
        assertThat(reconciled.bookingCode()).isNull();
    }

    @Test
    void nearStartCapsExpiryAndCanceledShowRequiresReconciliation() {
        LocalDateTime start = LocalDateTime.now(clock).plusMinutes(1).withNano(0);
        jdbc.update("update suat_chieu set bat_dau = ? where id = ?", start, show.id());
        try {
            var created = create();
            assertThat(created.expiresAt()).isBeforeOrEqualTo(start);
            jdbc.update("update suat_chieu set trang_thai = 0 where id = ?", show.id());
            assertThat(transfers.status(staff, created.reference()).qrUrl()).isNull();
            assertThat(transfers.confirm(staff, created.reference(),
                    new TransferConfirmation(created.amount(), null, null)).status()).isEqualTo(PaymentStatus.CAN_DOI_SOAT);
        } finally {
            jdbc.update("update suat_chieu set bat_dau = ?, trang_thai = 1 where id = ?", show.startTime(), show.id());
        }
    }

    @Test
    void freshHoldForSameSeatsCannotCompleteOldTransfer() {
        var old = create();
        jdbc.update("delete from ghe_suat_chieu where nguoi_dung_id = ?", employee.getId());
        holdSeats();
        var fresh = transfers.create(staff, show.id(), "fresh", null);
        assertThat(fresh.reference()).isNotEqualTo(old.reference());
        assertThat(transfers.status(staff, old.reference()).qrUrl()).isNull();
        assertThat(transfers.confirm(staff, old.reference(), new TransferConfirmation(old.amount(), null, null))
                .status()).isEqualTo(PaymentStatus.CAN_DOI_SOAT);
        assertThat(transfers.confirm(staff, fresh.reference(), new TransferConfirmation(fresh.amount(), null, null))
                .status()).isEqualTo(PaymentStatus.THANH_CONG);
        assertThat(jdbc.queryForObject("select count(*) from dat_ve where nhan_vien_id = ?",
                Integer.class, employee.getId())).isEqualTo(1);
    }

    @Test
    void wrongAmountRequiresReconciliation() {
        var created = create();
        assertThat(transfers.confirm(staff, created.reference(), new TransferConfirmation(created.amount() + 1, null, null))
                .status()).isEqualTo(PaymentStatus.CAN_DOI_SOAT);
        assertThat(jdbc.queryForObject("select count(*) from dat_ve where nhan_vien_id = ?", Integer.class, employee.getId())).isZero();
    }

    @Test
    void concurrentCreateAndConfirmReplay() throws Exception {
        holdSeats();
        var executor = Executors.newFixedThreadPool(3);
        try {
            var first = executor.submit(() -> transfers.create(staff, show.id(), "race", null));
            var second = executor.submit(() -> transfers.create(staff, show.id(), "race", null));
            var created = first.get();
            assertThat(second.get()).isEqualTo(created);
            var request = new TransferConfirmation(created.amount(), null, null);
            var paid = executor.submit(() -> transfers.confirm(staff, created.reference(), request));
            var replay = executor.submit(() -> transfers.confirm(staff, created.reference(), request));
            var statusRead = executor.submit(() -> transfers.status(staff, created.reference()));
            assertThat(replay.get()).isEqualTo(paid.get());
            assertThat(statusRead.get().status()).isIn(PaymentStatus.CHO_THANH_TOAN, PaymentStatus.THANH_CONG);
            assertThat(transfers.status(staff, created.reference()).status()).isEqualTo(PaymentStatus.THANH_CONG);
            assertThat(jdbc.queryForObject("select count(*) from dat_ve where nhan_vien_id = ?",
                    Integer.class, employee.getId())).isEqualTo(1);
            assertThat(jdbc.queryForObject("select count(*) from thanh_toan where nhan_vien_id = ?",
                    Integer.class, employee.getId())).isEqualTo(1);
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void failedBookingRollsBackPayment() {
        var created = create();
        assertThatThrownBy(() -> transfers.confirm(staff, created.reference(),
                new TransferConfirmation(created.amount(), null, "x".repeat(256)))).isInstanceOf(RuntimeException.class);
        assertThat(transfers.status(staff, created.reference()).status()).isEqualTo(PaymentStatus.CHO_THANH_TOAN);
    }

    @Test
    void otherStaffCannotReadOrConfirm() {
        var created = create();
        var other = users.findById(1L).orElseThrow();
        assertThatThrownBy(() -> transfers.status(new CustomUserDetails(other), created.reference()))
                .isInstanceOf(BusinessException.class);
        jdbc.update("update nguoi_dung set rap_id = ? where id = ?", 2L, employee.getId());
        var reassigned = new CustomUserDetails(users.findByUsername("transfer_test").orElseThrow());
        assertThatThrownBy(() -> transfers.confirm(reassigned, created.reference(),
                new TransferConfirmation(created.amount(), null, null))).isInstanceOf(BusinessException.class);
    }

    @AfterEach
    void cleanup() {
        if (employee == null) return;
        jdbc.update("delete from thanh_toan where nhan_vien_id = ?", employee.getId());
        jdbc.update("delete from ghe_suat_chieu where dat_ve_id in (select id from dat_ve where nhan_vien_id = ?)", employee.getId());
        jdbc.update("delete from ghe_suat_chieu where nguoi_dung_id = ? and trang_thai_ghe = 'DANG_GIU'", employee.getId());
        jdbc.update("delete from dat_ve where nhan_vien_id = ?", employee.getId());
        jdbc.update("delete from nguoi_dung where id = ?", employee.getId());
    }
}
