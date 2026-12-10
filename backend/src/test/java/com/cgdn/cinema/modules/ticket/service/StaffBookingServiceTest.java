package com.cgdn.cinema.modules.ticket.service;

import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.infrastructure.export.ThermalTicketPdfExporter;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Counts;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Detail;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatus;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatusFilter;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.SeatItem;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Summary;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingRepository;
import com.cgdn.cinema.modules.user.entity.User;
import com.cgdn.cinema.security.CustomUserDetails;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class StaffBookingServiceTest {

    private static final Instant FIXED_INSTANT = Instant.parse("2026-11-25T11:00:00Z");
    private static final LocalDateTime NOW_VN = LocalDateTime.of(2026, 11, 25, 18, 0);

    private final StaffBookingRepository repository = mock(StaffBookingRepository.class);
    private final ThermalTicketPdfExporter exporter = mock(ThermalTicketPdfExporter.class);
    private final Clock clock = Clock.fixed(FIXED_INSTANT, ZoneOffset.UTC);
    private final StaffBookingService service = new StaffBookingService(repository, exporter, clock);

    @Test
    void staffUsesOwnCinemaScopeEvenWhenCinemaIdParamIsProvided() {
        CustomUserDetails staff = principal(2L, Role.NHAN_VIEN, 1L);
        when(repository.countBookings(1L, NOW_VN)).thenReturn(new Counts(1, 1, 0, 0, 1));
        when(repository.findBookings(1L, "VE", PickupStatusFilter.ALL, NOW_VN, 0, 10))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 10), 0));

        var response = service.getBookings(staff, "VE", PickupStatusFilter.ALL, 99L, 0, 10);

        assertThat(response.serverTime()).isEqualTo(NOW_VN);
        assertThat(response.timeZone()).isEqualTo("Asia/Ho_Chi_Minh");
        verify(repository).countBookings(1L, NOW_VN);
        verify(repository).findBookings(1L, "VE", PickupStatusFilter.ALL, NOW_VN, 0, 10);
    }

    @Test
    void adminCanFilterByCinemaOrViewAll() {
        CustomUserDetails admin = principal(1L, Role.ADMIN, null);
        when(repository.countBookings(3L, NOW_VN)).thenReturn(new Counts(2, 1, 1, 0, 1));
        when(repository.findBookings(3L, null, PickupStatusFilter.PENDING, NOW_VN, 0, 6))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 6), 0));

        var response = service.getBookings(admin, null, PickupStatusFilter.PENDING, 3L, 0, 6);

        assertThat(response.counts().pending()).isEqualTo(1);
        verify(repository).countBookings(3L, NOW_VN);
    }

    @Test
    void customerIsRejectedBeforeDatabaseAccess() {
        CustomUserDetails customer = principal(4L, Role.KHACH_HANG, null);

        assertThatThrownBy(() -> service.getBookings(customer, null, PickupStatusFilter.ALL, null, 0, 10))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        assertThatThrownBy(() -> service.getBookingDetail(customer, "VE-01", null))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        assertThatThrownBy(() -> service.getBookingDetail(customer, "VE-01", "QR"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        assertThatThrownBy(() -> service.collectBooking(customer, "VE-01"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        assertThatThrownBy(() -> service.exportBookingPdf(customer, "VE-01"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        verifyNoInteractions(repository, exporter);
    }

    @Test
    void staffWithoutCinemaIdIsRejectedWithForbiddenBeforeDatabaseAccess() {
        CustomUserDetails unassignedStaff = principal(5L, Role.NHAN_VIEN, null);

        assertThatThrownBy(() -> service.getBookings(unassignedStaff, null, PickupStatusFilter.ALL, 1L, 0, 10))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        assertThatThrownBy(() -> service.getBookingDetail(unassignedStaff, "VE-01", null))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        assertThatThrownBy(() -> service.getBookingDetail(unassignedStaff, "VE-01", "QR"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        assertThatThrownBy(() -> service.collectBooking(unassignedStaff, "VE-01"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        assertThatThrownBy(() -> service.exportBookingPdf(unassignedStaff, "VE-01"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        verifyNoInteractions(repository, exporter);
    }

    @Test
    void adminCanViewBookingDetailWithoutQrSourceAcrossAllCinemas() {
        CustomUserDetails admin = principal(1L, Role.ADMIN, null);
        Detail detail = sampleDetail(NOW_VN.plusHours(2), null);
        when(repository.findDetailByCode("VE-01", null)).thenReturn(Optional.of(detail));

        var response = service.getBookingDetail(admin, "VE-01", null);

        assertThat(response.bookingCode()).isEqualTo("VE-01");
        assertThat(response.pickupStatus()).isEqualTo(PickupStatus.PENDING);
        verify(repository).findDetailByCode("VE-01", null);
    }

    @Test
    void adminIsRejectedFromQrLookupWithForbiddenBeforeDatabaseAccess() {
        CustomUserDetails admin = principal(1L, Role.ADMIN, null);

        assertThatThrownBy(() -> service.getBookingDetail(admin, "VE-01", "QR"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        assertThatThrownBy(() -> service.getBookingDetail(admin, "VE-01", "qr"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        verifyNoInteractions(repository, exporter);
    }

    @Test
    void adminIsRejectedFromCollectBookingWithForbiddenBeforeDatabaseAccess() {
        CustomUserDetails admin = principal(1L, Role.ADMIN, null);

        assertThatThrownBy(() -> service.collectBooking(admin, "VE-01"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        assertThatThrownBy(() -> service.collectBooking(admin, "VE-01", "idem-admin-1"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        verifyNoInteractions(repository, exporter);
    }

    @Test
    void adminIsRejectedFromExportBookingPdfWithForbiddenBeforeDatabaseAccess() {
        CustomUserDetails admin = principal(1L, Role.ADMIN, null);

        assertThatThrownBy(() -> service.exportBookingPdf(admin, "VE-01"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.FORBIDDEN);
        verifyNoInteractions(repository, exporter);
    }

    @Test
    void qrLookupReturnsQrCodeInvalidWhenMissing() {
        CustomUserDetails staff = principal(2L, Role.NHAN_VIEN, 1L);
        when(repository.findDetailByCode("BAD-QR", 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getBookingDetail(staff, "BAD-QR", "QR"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.QR_CODE_INVALID);
    }

    @Test
    void collectThrowsConflictWhenAtomicUpdateReturnsZero() {
        CustomUserDetails staff = principal(2L, Role.NHAN_VIEN, 1L);
        Detail detail = sampleDetail(NOW_VN.plusHours(2), null);
        when(repository.findDetailByCode("VE-01", 1L)).thenReturn(Optional.of(detail));
        when(repository.markCollectedAtomically(10L, NOW_VN)).thenReturn(0);

        assertThatThrownBy(() -> service.collectBooking(staff, "VE-01"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.BOOKING_ALREADY_COLLECTED);
    }

    @Test
    void collectRejectsExpiredShowtime() {
        CustomUserDetails staff = principal(2L, Role.NHAN_VIEN, 1L);
        Detail detail = sampleDetail(NOW_VN.minusMinutes(1), null);
        when(repository.findDetailByCode("VE-01", 1L)).thenReturn(Optional.of(detail));

        assertThatThrownBy(() -> service.collectBooking(staff, "VE-01"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.BOOKING_EXPIRED);
    }

    @Test
    void exportPdfAllowsCollectedAndPendingButBlocksExpired() {
        CustomUserDetails staff = principal(2L, Role.NHAN_VIEN, 1L);
        Detail collected = sampleDetail(NOW_VN.minusHours(2), NOW_VN.minusHours(3));
        Detail expired = sampleDetail(NOW_VN.minusMinutes(1), null);
        when(repository.findDetailByCode("VE-COL", 1L)).thenReturn(Optional.of(collected));
        when(repository.findDetailByCode("VE-EXP", 1L)).thenReturn(Optional.of(expired));
        when(exporter.export(collected)).thenReturn(new byte[]{1, 2, 3});

        assertThat(service.exportBookingPdf(staff, "VE-COL")).containsExactly(1, 2, 3);
        assertThatThrownBy(() -> service.exportBookingPdf(staff, "VE-EXP"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.BOOKING_EXPIRED);
    }

    @Test
    void collectSucceedsAndReturnsCollectedTimestamp() {
        CustomUserDetails staff = principal(2L, Role.NHAN_VIEN, 1L);
        Detail pending = sampleDetail(NOW_VN.plusHours(2), null);
        when(repository.findDetailByCode("VE-01", 1L)).thenReturn(Optional.of(pending));
        when(repository.markCollectedAtomically(10L, NOW_VN)).thenReturn(1);

        var result = service.collectBooking(staff, "VE-01");

        assertThat(result.pickupStatus()).isEqualTo(PickupStatus.COLLECTED);
        assertThat(result.collectedAt()).isEqualTo(NOW_VN);
        assertThat(result.seatCount()).isEqualTo(1);
    }

    @Test
    void collectReplaysResponseForSameIdempotencyKeyAndRejectsKeyReuseOnOtherBooking() {
        CustomUserDetails staff = principal(2L, Role.NHAN_VIEN, 1L);
        Detail pending = sampleDetail(NOW_VN.plusHours(2), null);
        when(repository.findDetailByCode("VE-01", 1L)).thenReturn(Optional.of(pending));
        when(repository.markCollectedAtomically(10L, NOW_VN)).thenReturn(1);

        var first = service.collectBooking(staff, "VE-01", "key-1");
        var replay = service.collectBooking(staff, "VE-01", "key-1");

        assertThat(replay).isEqualTo(first);
        verify(repository, times(1)).markCollectedAtomically(10L, NOW_VN);

        assertThatThrownBy(() -> service.collectBooking(staff, "VE-02", "key-1"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.INVALID_REQUEST);
    }

    @Test
    void collectRejectsOversizedIdempotencyKey() {
        CustomUserDetails staff = principal(2L, Role.NHAN_VIEN, 1L);
        String longKey = "x".repeat(101);

        assertThatThrownBy(() -> service.collectBooking(staff, "VE-01", longKey))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.INVALID_REQUEST);
        verifyNoInteractions(repository, exporter);
    }
    private Detail sampleDetail(LocalDateTime endsAt, LocalDateTime collectedAt) {
        Summary summary = new Summary(
                10L, "VE-01", "ONLINE", "Nguyễn Văn An", "0905123456",
                1L, "Đào, Phở và Piano", 5L, endsAt.minusHours(2), endsAt,
                1L, "Phòng 01", 1L, "Lumière Landmark 81", "TP. HCM",
                List.of("F5"), BigDecimal.valueOf(90000), NOW_VN.minusHours(4), collectedAt);
        return new Detail(
                summary,
                "an@example.test",
                BigDecimal.valueOf(90000),
                BigDecimal.ZERO,
                List.of(new SeatItem(1L, "F", 5, "F5", "VIP", BigDecimal.valueOf(90000))),
                List.of());
    }

    private CustomUserDetails principal(long id, Role role, Long cinemaId) {
        User user = new User();
        user.setId(id);
        user.setUsername("user" + id);
        user.setPassword("hashed");
        user.setFullName("User " + id);
        user.setEmail("user" + id + "@example.test");
        user.setRole(role);
        user.setCinemaId(cinemaId);
        user.setStatus(RecordStatus.ACTIVE.getCode());
        return new CustomUserDetails(user);
    }
}
