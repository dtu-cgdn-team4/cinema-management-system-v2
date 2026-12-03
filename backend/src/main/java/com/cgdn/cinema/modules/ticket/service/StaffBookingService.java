package com.cgdn.cinema.modules.ticket.service;

import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.infrastructure.export.ThermalTicketPdfExporter;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingDetailResponse;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse.Counts;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse.Item;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse.Movie;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse.Showtime;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Detail;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatus;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatusFilter;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Summary;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingRepository;
import com.cgdn.cinema.security.CustomUserDetails;
import java.time.Clock;
import java.time.LocalDateTime;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Nghiệp vụ tra cứu vé và xuất file PDF khổ nhiệt 80mm cho nhân viên. */
@Slf4j
@Service
public class StaffBookingService {

    private static final String CURRENCY = "VND";
    private static final String QR_SOURCE = "QR";

    private final StaffBookingRepository repository;
    private final ThermalTicketPdfExporter pdfExporter;
    private final Clock clock;

    public StaffBookingService(
            StaffBookingRepository repository,
            ThermalTicketPdfExporter pdfExporter,
            Clock clock) {
        this.repository = repository;
        this.pdfExporter = pdfExporter;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public StaffBookingListResponse getBookings(
            CustomUserDetails principal,
            String keyword,
            PickupStatusFilter status,
            Long requestedCinemaId,
            int page,
            int size) {
        Long cinemaScope = resolveCinemaScope(principal, requestedCinemaId);
        if (page < 0 || size < 1 || size > 100 || status == null) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    "page phải từ 0, size từ 1 đến 100 và status phải hợp lệ.");
        }

        LocalDateTime now = nowVietnam();
        var counts = repository.countBookings(cinemaScope, now);
        var items = repository.findBookings(cinemaScope, keyword, status, now, page, size)
                .map(summary -> toListItem(summary, now));

        return new StaffBookingListResponse(
                PageResponse.from(items),
                new Counts(counts.all(), counts.pending(), counts.collected(),
                        counts.expired(), counts.today()),
                now,
                AppConstants.ZONE.getId());
    }

    @Transactional(readOnly = true)
    public StaffBookingDetailResponse getBookingDetail(
            CustomUserDetails principal, String bookingCode, String source) {
        Long cinemaScope = resolveCinemaScope(principal, null);
        boolean isQrSource = QR_SOURCE.equalsIgnoreCase(source);
        ErrorCode notFoundCode = isQrSource ? ErrorCode.QR_CODE_INVALID : ErrorCode.BOOKING_NOT_FOUND;

        if (bookingCode == null || bookingCode.isBlank() || bookingCode.trim().length() > 50) {
            throw new BusinessException(notFoundCode);
        }

        Detail detail = repository.findDetailByCode(bookingCode.trim(), cinemaScope)
                .orElseThrow(() -> new BusinessException(notFoundCode));

        LocalDateTime now = nowVietnam();
        Summary summary = detail.summary();
        PickupStatus status = computePickupStatus(summary.collectedAt(), summary.endsAt(), now);

        return new StaffBookingDetailResponse(
                summary.bookingCode(),
                summary.channel(),
                status,
                summary.paidAt(),
                summary.collectedAt(),
                new StaffBookingDetailResponse.Movie(summary.movieId(), summary.movieTitle()),
                new StaffBookingDetailResponse.Cinema(
                        summary.cinemaId(), summary.cinemaName(), summary.cinemaAddress()),
                new StaffBookingDetailResponse.Room(summary.roomId(), summary.roomName()),
                new StaffBookingDetailResponse.Showtime(
                        summary.showtimeId(), summary.startsAt(), summary.endsAt()),
                new StaffBookingDetailResponse.Customer(
                        summary.customerName(), summary.customerPhone(), detail.customerEmail()),
                detail.seats().stream()
                        .map(seat -> new StaffBookingDetailResponse.SeatTicket(
                                seat.seatId(),
                                seat.seatCode(),
                                seat.seatType(),
                                seat.price(),
                                summary.bookingCode() + "-" + seat.seatCode()))
                        .toList(),
                detail.subtotal(),
                detail.discountAmount(),
                summary.totalAmount(),
                CURRENCY,
                detail.payments().stream()
                        .map(payment -> new StaffBookingDetailResponse.Payment(
                                payment.method(),
                                payment.amount(),
                                payment.transactionCode(),
                                payment.status(),
                                payment.occurredAt()))
                        .toList(),
                now,
                AppConstants.ZONE.getId());
    }

    @Transactional(readOnly = true)
    public byte[] exportBookingPdf(CustomUserDetails principal, String bookingCode) {
        Long cinemaScope = resolveCinemaScope(principal, null);
        Detail detail = loadDetailOrThrow(bookingCode, cinemaScope);
        LocalDateTime now = nowVietnam();
        PickupStatus status = computePickupStatus(
                detail.summary().collectedAt(), detail.summary().endsAt(), now);
        if (status == PickupStatus.EXPIRED) {
            throw new BusinessException(ErrorCode.BOOKING_EXPIRED);
        }
        if (status == PickupStatus.COLLECTED) {
            log.info("AUDIT_TICKET_REPRINT bookingCode={} staffId={} staffUsername={} role={} cinemaId={}",
                    detail.summary().bookingCode(),
                    principal.getId(),
                    principal.getUsername(),
                    principal.getRole(),
                    detail.summary().cinemaId());
        }
        return pdfExporter.export(detail);
    }

    private Detail loadDetailOrThrow(String bookingCode, Long cinemaScope) {
        if (bookingCode == null || bookingCode.isBlank() || bookingCode.trim().length() > 50) {
            throw new BusinessException(ErrorCode.BOOKING_NOT_FOUND);
        }
        return repository.findDetailByCode(bookingCode.trim(), cinemaScope)
                .orElseThrow(() -> new BusinessException(ErrorCode.BOOKING_NOT_FOUND));
    }

    private Long resolveCinemaScope(CustomUserDetails principal, Long requestedCinemaId) {
        if (principal == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        Role role = principal.getRole();
        if (role == Role.NHAN_VIEN) {
            if (principal.getCinemaId() == null) {
                throw new BusinessException(ErrorCode.FORBIDDEN);
            }
            return principal.getCinemaId();
        }
        if (role == Role.ADMIN) {
            return requestedCinemaId;
        }
        throw new BusinessException(ErrorCode.FORBIDDEN);
    }

    private PickupStatus computePickupStatus(
            LocalDateTime collectedAt, LocalDateTime endsAt, LocalDateTime now) {
        if (collectedAt != null) {
            return PickupStatus.COLLECTED;
        }
        if (endsAt.isBefore(now)) {
            return PickupStatus.EXPIRED;
        }
        return PickupStatus.PENDING;
    }

    private Item toListItem(Summary summary, LocalDateTime now) {
        return new Item(
                summary.bookingCode(),
                summary.channel(),
                summary.customerName(),
                summary.customerPhone(),
                new Movie(summary.movieId(), summary.movieTitle()),
                new Showtime(
                        summary.showtimeId(),
                        summary.startsAt(),
                        summary.endsAt(),
                        summary.roomName(),
                        summary.cinemaId(),
                        summary.cinemaName()),
                summary.seats(),
                summary.totalAmount(),
                CURRENCY,
                computePickupStatus(summary.collectedAt(), summary.endsAt(), now),
                summary.paidAt(),
                summary.collectedAt());
    }

    private LocalDateTime nowVietnam() {
        return LocalDateTime.ofInstant(clock.instant(), AppConstants.ZONE);
    }
}
