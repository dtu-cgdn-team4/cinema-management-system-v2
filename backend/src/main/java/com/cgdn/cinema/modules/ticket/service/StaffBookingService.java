package com.cgdn.cinema.modules.ticket.service;

import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.infrastructure.export.ThermalTicketPdfExporter;
import com.cgdn.cinema.modules.ticket.dto.response.CollectBookingResponse;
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
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Nghiệp vụ tra cứu vé, xác nhận nhận vé và xuất file PDF khổ nhiệt 80mm cho nhân viên. */
@Slf4j
@Service
public class StaffBookingService {

    private static final String CURRENCY = "VND";
    private static final String QR_SOURCE = "QR";
    private static final Duration IDEMPOTENCY_TTL = Duration.ofMinutes(5);
    private static final int MAX_IDEMPOTENCY_ENTRIES = 2000;
    private static final int MAX_IDEMPOTENCY_KEY_LENGTH = 100;
    private static final int MAX_BOOKING_CODE_LENGTH = 50;
    private static final int MAX_QR_CODE_LENGTH = 64;

    private final StaffBookingRepository repository;
    private final ThermalTicketPdfExporter pdfExporter;
    private final Clock clock;
    // ponytail: in-memory TTL cache (5m, max 2000); move to Redis/DB when scaling to multiple instances
    private final ConcurrentHashMap<String, IdempotencyEntry> collectIdempotencyCache =
            new ConcurrentHashMap<>();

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
        return getBookings(principal, keyword, status, requestedCinemaId, null, null, page, size);
    }

    @Transactional(readOnly = true)
    public StaffBookingListResponse getBookings(
            CustomUserDetails principal,
            String keyword,
            PickupStatusFilter status,
            Long requestedCinemaId,
            LocalDate paidDate,
            LocalDate showtimeDate,
            int page,
            int size) {
        Long cinemaScope = resolveCinemaScope(principal, requestedCinemaId);
        if (page < 0 || size < 1 || size > 100 || status == null) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    "page phải từ 0, size từ 1 đến 100 và status phải hợp lệ.");
        }

        LocalDateTime now = nowVietnam();
        var counts = repository.countBookings(cinemaScope, now);
        var bookingPage = paidDate == null && showtimeDate == null
                ? repository.findBookings(cinemaScope, keyword, status, now, page, size)
                : repository.findBookings(cinemaScope, keyword, status, now,
                        paidDate, showtimeDate, page, size);
        var items = bookingPage.map(summary -> toListItem(summary, now));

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
        boolean isQrSource = QR_SOURCE.equalsIgnoreCase(source);
        Long cinemaScope = isQrSource
                ? requireStaffCinemaScope(principal)
                : resolveCinemaScope(principal, null);
        ErrorCode notFoundCode = isQrSource ? ErrorCode.QR_CODE_INVALID : ErrorCode.BOOKING_NOT_FOUND;

        int maxCodeLength = isQrSource ? MAX_QR_CODE_LENGTH : MAX_BOOKING_CODE_LENGTH;
        if (bookingCode == null || bookingCode.isBlank() || bookingCode.trim().length() > maxCodeLength) {
            throw new BusinessException(notFoundCode);
        }

        String normalizedCode = bookingCode.trim();
        Optional<Detail> matchingDetail = isQrSource
                ? findDetailByQrCode(normalizedCode, cinemaScope)
                : repository.findDetailByCode(normalizedCode, cinemaScope);
        Detail detail = matchingDetail.orElseThrow(() -> new BusinessException(notFoundCode));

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

    @Transactional
    public CollectBookingResponse collectBooking(CustomUserDetails principal, String bookingCode) {
        return collectBooking(principal, bookingCode, null);
    }

    @Transactional
    public CollectBookingResponse collectBooking(
            CustomUserDetails principal, String bookingCode, String idempotencyKey) {
        Long cinemaScope = requireStaffCinemaScope(principal);
        String normalizedKey = normalizeIdempotencyKey(idempotencyKey);
        Instant nowInstant = clock.instant();
        LocalDateTime now = LocalDateTime.ofInstant(nowInstant, AppConstants.ZONE);

        String cacheKey = null;
        if (normalizedKey != null) {
            cacheKey = principal.getId() + ":" + normalizedKey;
            IdempotencyEntry existing = collectIdempotencyCache.get(cacheKey);
            if (existing != null) {
                if (!existing.expiresAt().isAfter(nowInstant)) {
                    collectIdempotencyCache.remove(cacheKey, existing);
                } else if (bookingCode != null
                        && existing.normalizedBookingCode().equalsIgnoreCase(bookingCode.trim())) {
                    log.info("AUDIT_TICKET_COLLECT_REPLAY bookingCode={} staffId={} staffUsername={} idempotencyKey={}",
                            existing.response().bookingCode(),
                            principal.getId(),
                            principal.getUsername(),
                            normalizedKey);
                    return existing.response();
                } else {
                    throw new BusinessException(
                            ErrorCode.INVALID_REQUEST,
                            "Idempotency-Key đã được sử dụng cho đơn đặt vé khác.");
                }
            }
        }

        Detail detail = loadDetailOrThrow(bookingCode, cinemaScope);
        Summary summary = detail.summary();

        if (summary.collectedAt() != null) {
            throw new BusinessException(ErrorCode.BOOKING_ALREADY_COLLECTED);
        }
        if (summary.endsAt().isBefore(now)) {
            throw new BusinessException(ErrorCode.BOOKING_EXPIRED);
        }

        int updated = repository.markCollectedAtomically(summary.id(), now);
        if (updated == 0) {
            throw new BusinessException(ErrorCode.BOOKING_ALREADY_COLLECTED);
        }

        CollectBookingResponse response = new CollectBookingResponse(
                summary.bookingCode(),
                PickupStatus.COLLECTED,
                now,
                detail.seats().size(),
                now,
                AppConstants.ZONE.getId());

        log.info("AUDIT_TICKET_COLLECT bookingCode={} bookingId={} staffId={} staffUsername={} role={} cinemaId={} seatCount={} collectedAt={}",
                summary.bookingCode(),
                summary.id(),
                principal.getId(),
                principal.getUsername(),
                principal.getRole(),
                summary.cinemaId(),
                detail.seats().size(),
                now);

        if (cacheKey != null) {
            if (collectIdempotencyCache.size() >= MAX_IDEMPOTENCY_ENTRIES) {
                collectIdempotencyCache.entrySet()
                        .removeIf(entry -> !entry.getValue().expiresAt().isAfter(nowInstant));
            }
            if (collectIdempotencyCache.size() < MAX_IDEMPOTENCY_ENTRIES) {
                collectIdempotencyCache.put(cacheKey, new IdempotencyEntry(
                        summary.bookingCode(), response, nowInstant.plus(IDEMPOTENCY_TTL)));
            }
        }
        return response;
    }

    @Transactional(readOnly = true)
    public byte[] exportBookingPdf(CustomUserDetails principal, String bookingCode) {
        Long cinemaScope = requireStaffCinemaScope(principal);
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

    private String normalizeIdempotencyKey(String idempotencyKey) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            return null;
        }
        String trimmed = idempotencyKey.trim();
        if (trimmed.length() > MAX_IDEMPOTENCY_KEY_LENGTH) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    "Idempotency-Key tối đa " + MAX_IDEMPOTENCY_KEY_LENGTH + " ký tự.");
        }
        return trimmed;
    }

    private record IdempotencyEntry(
            String normalizedBookingCode,
            CollectBookingResponse response,
            Instant expiresAt) {
    }

    private Detail loadDetailOrThrow(String bookingCode, Long cinemaScope) {
        if (bookingCode == null || bookingCode.isBlank()
                || bookingCode.trim().length() > MAX_BOOKING_CODE_LENGTH) {
            throw new BusinessException(ErrorCode.BOOKING_NOT_FOUND);
        }
        return repository.findDetailByCode(bookingCode.trim(), cinemaScope)
                .orElseThrow(() -> new BusinessException(ErrorCode.BOOKING_NOT_FOUND));
    }

    private Optional<Detail> findDetailByQrCode(String qrCode, Long cinemaScope) {
        Optional<Detail> bookingCodeMatch = repository.findDetailByCode(qrCode, cinemaScope);
        if (bookingCodeMatch.isPresent()) {
            return bookingCodeMatch;
        }

        int seatSeparator = qrCode.lastIndexOf('-');
        if (seatSeparator <= 0 || seatSeparator == qrCode.length() - 1) {
            return Optional.empty();
        }

        String bookingCode = qrCode.substring(0, seatSeparator);
        String seatCode = qrCode.substring(seatSeparator + 1);
        return repository.findDetailByCode(bookingCode, cinemaScope)
                .filter(detail -> detail.seats().stream()
                        .anyMatch(seat -> seat.seatCode().equalsIgnoreCase(seatCode)));
    }

    private Long resolveCinemaScope(CustomUserDetails principal, Long requestedCinemaId) {
        if (principal == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        if (principal.getRole() == Role.ADMIN) {
            return requestedCinemaId;
        }
        return requireStaffCinemaScope(principal);
    }

    private Long requireStaffCinemaScope(CustomUserDetails principal) {
        if (principal == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        if (principal.getRole() == Role.NHAN_VIEN && principal.getCinemaId() != null) {
            return principal.getCinemaId();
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
