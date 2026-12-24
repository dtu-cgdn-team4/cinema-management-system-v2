package com.cgdn.cinema.modules.ticket.service;

import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.Role;
import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.infrastructure.export.ThermalTicketPdfExporter;
import com.cgdn.cinema.modules.ticket.dto.request.ReprintTicketRequest;
import com.cgdn.cinema.modules.ticket.dto.request.SeatCheckinRequest;
import com.cgdn.cinema.modules.ticket.dto.request.VerifyReprintRequest;
import com.cgdn.cinema.modules.ticket.dto.response.AdminReprintListResponse;
import com.cgdn.cinema.modules.ticket.dto.response.AdminReprintListResponse.AdminReprintItem;
import com.cgdn.cinema.modules.ticket.dto.response.AdminReprintListResponse.SummaryCounts;
import com.cgdn.cinema.modules.ticket.dto.response.CollectBookingResponse;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingDetailResponse;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse.Counts;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse.Item;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse.Movie;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse.Showtime;
import com.cgdn.cinema.modules.ticket.dto.response.TicketCheckinLookupResponse;
import com.cgdn.cinema.modules.ticket.dto.response.TicketCheckinLookupResponse.CheckinSeat;
import com.cgdn.cinema.modules.ticket.dto.response.TicketCheckinResponse;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Detail;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatus;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatusFilter;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.ReprintAlertType;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.ReprintLogItem;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.ReprintReasonCode;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.SeatItem;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Summary;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingRepository;
import com.cgdn.cinema.security.CustomUserDetails;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Nghiệp vụ tra cứu vé, kiểm soát in lại, soát vé QR 1 lần dùng và xuất PDF 80mm. */
@Slf4j
@Service
public class StaffBookingService {

    static final int STAFF_DAILY_REPRINT_ALERT_THRESHOLD = 3;
    static final int BOOKING_REPRINT_ALERT_THRESHOLD = 2;

    private static final String CURRENCY = "VND";
    private static final String QR_SOURCE = "QR";
    private static final Duration IDEMPOTENCY_TTL = Duration.ofMinutes(5);
    private static final int MAX_IDEMPOTENCY_ENTRIES = 2000;
    private static final int MAX_IDEMPOTENCY_KEY_LENGTH = 100;
    private static final int MAX_BOOKING_CODE_LENGTH = 50;
    private static final int MAX_QR_CODE_LENGTH = 64;
    private static final int MIN_OTHER_REASON_LENGTH = 5;
    private static final int MAX_REASON_DETAIL_LENGTH = 500;
    private static final DateTimeFormatter CHECKIN_TIME_FMT =
            DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");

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
                summary.printCount(),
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
                                summary.bookingCode() + "-" + seat.seatCode(),
                                seat.checkedInAt() != null,
                                seat.checkedInAt(),
                                seat.checkedInByName()))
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

    @Transactional
    public byte[] exportBookingPdf(CustomUserDetails principal, String bookingCode) {
        Long cinemaScope = requireStaffCinemaScope(principal);
        Detail detail = loadDetailOrThrow(bookingCode, cinemaScope);
        LocalDateTime now = nowVietnam();
        PickupStatus status = computePickupStatus(
                detail.summary().collectedAt(), detail.summary().endsAt(), now);
        if (status == PickupStatus.EXPIRED) {
            throw new BusinessException(ErrorCode.BOOKING_EXPIRED);
        }
        if (detail.summary().printCount() > 0) {
            throw new BusinessException(ErrorCode.TICKET_REPRINT_REASON_REQUIRED);
        }
        int marked = repository.markFirstPrintAtomically(detail.summary().id(), now);
        if (marked == 0) {
            throw new BusinessException(ErrorCode.TICKET_REPRINT_REASON_REQUIRED);
        }
        return pdfExporter.export(detail, 0);
    }

    /** In lại vé PDF khổ 80mm kèm lý do bắt buộc, ghi lịch sử CSDL và cảnh báo bất thường. */
    @Transactional
    public byte[] reprintBookingPdf(
            CustomUserDetails principal, String bookingCode, ReprintTicketRequest request) {
        Long cinemaScope = requireStaffCinemaScope(principal);
        if (request == null) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    "Vui lòng cung cấp lý do in lại vé.");
        }
        ReprintReasonCode reasonCode = parseReasonCode(request.reasonCode());
        String reasonDetail = normalizeReasonDetail(reasonCode, request.reasonDetail());

        Detail detail = loadDetailOrThrow(bookingCode, cinemaScope);
        Summary summary = detail.summary();
        LocalDateTime now = nowVietnam();
        if (summary.endsAt().isBefore(now)) {
            throw new BusinessException(ErrorCode.BOOKING_EXPIRED);
        }
        if (summary.printCount() <= 0) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    "Vé này chưa được in lần đầu, không cần thao tác in lại.");
        }

        int updated = repository.incrementPrintCountAtomically(summary.id(), now);
        if (updated == 0) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    "Không thể cập nhật số lần in vé, vui lòng thử lại.");
        }
        int newPrintCount = repository.findPrintCount(summary.id());
        int reprintNumber = Math.max(1, newPrintCount - 1);

        LocalDateTime dayStart = now.toLocalDate().atStartOfDay();
        long priorStaffReprintsToday = repository.countStaffReprintsInDay(
                principal.getId(), dayStart, dayStart.plusDays(1));
        boolean staffExceeded =
                (priorStaffReprintsToday + 1) >= STAFF_DAILY_REPRINT_ALERT_THRESHOLD;
        boolean bookingExceeded = reprintNumber >= BOOKING_REPRINT_ALERT_THRESHOLD;
        boolean abnormalAlert = staffExceeded || bookingExceeded;
        ReprintAlertType alertType = resolveAlertType(staffExceeded, bookingExceeded);

        repository.insertReprintLog(
                summary.id(),
                principal.getId(),
                summary.cinemaId(),
                reprintNumber,
                reasonCode.name(),
                reasonDetail,
                now,
                abnormalAlert,
                alertType != null ? alertType.name() : null);

        log.info("AUDIT_TICKET_REPRINT bookingCode={} reprintNumber={} reason={} staffId={} "
                        + "staffUsername={} cinemaId={} abnormalAlert={} alertType={}",
                summary.bookingCode(), reprintNumber, reasonCode.name(), principal.getId(),
                principal.getUsername(), summary.cinemaId(), abnormalAlert, alertType);

        return pdfExporter.export(detail, reprintNumber);
    }

    /** Tra cứu mã QR để nhân viên đối chiếu ghế và soát vé vào rạp 1 lần dùng. */
    @Transactional(readOnly = true)
    public TicketCheckinLookupResponse lookupCheckinByQr(
            CustomUserDetails principal, String rawQrCode) {
        Long cinemaScope = requireStaffCinemaScope(principal);
        if (rawQrCode == null || rawQrCode.isBlank()
                || rawQrCode.trim().length() > MAX_QR_CODE_LENGTH) {
            throw new BusinessException(ErrorCode.QR_CODE_INVALID);
        }
        QrResolution resolution = resolveQrCode(rawQrCode.trim(), cinemaScope)
                .orElseThrow(() -> new BusinessException(ErrorCode.QR_CODE_INVALID));
        Detail detail = resolution.detail();
        Summary summary = detail.summary();
        LocalDateTime now = nowVietnam();
        PickupStatus status = computePickupStatus(summary.collectedAt(), summary.endsAt(), now);
        boolean expired = summary.endsAt().isBefore(now);

        boolean alreadyUsed = resolution.scannedSeatCode() != null
                ? detail.seats().stream()
                        .filter(s -> s.seatCode().equalsIgnoreCase(resolution.scannedSeatCode()))
                        .anyMatch(s -> s.checkedInAt() != null)
                : !detail.seats().isEmpty()
                        && detail.seats().stream().allMatch(s -> s.checkedInAt() != null);

        return new TicketCheckinLookupResponse(
                summary.bookingCode(),
                summary.channel(),
                status,
                expired,
                alreadyUsed,
                resolution.scannedSeatCode(),
                new StaffBookingDetailResponse.Movie(summary.movieId(), summary.movieTitle()),
                new StaffBookingDetailResponse.Cinema(
                        summary.cinemaId(), summary.cinemaName(), summary.cinemaAddress()),
                new StaffBookingDetailResponse.Room(summary.roomId(), summary.roomName()),
                new StaffBookingDetailResponse.Showtime(
                        summary.showtimeId(), summary.startsAt(), summary.endsAt()),
                new StaffBookingDetailResponse.Customer(
                        summary.customerName(), summary.customerPhone(), detail.customerEmail()),
                detail.seats().stream()
                        .map(seat -> new CheckinSeat(
                                seat.showtimeSeatId(),
                                seat.seatCode(),
                                seat.seatType(),
                                summary.bookingCode() + "-" + seat.seatCode(),
                                seat.checkedInAt() != null,
                                seat.checkedInAt(),
                                seat.checkedInByName()))
                        .toList(),
                now,
                AppConstants.ZONE.getId());
    }

    /** Xác nhận soát vé vào rạp atomic cho các ghế đã chọn (chặn dùng lại QR cũ). */
    @Transactional
    public TicketCheckinResponse checkInSeats(
            CustomUserDetails principal, SeatCheckinRequest request) {
        Long cinemaScope = requireStaffCinemaScope(principal);
        if (request == null || request.bookingCode() == null || request.bookingCode().isBlank()
                || request.seatCodes() == null || request.seatCodes().isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    "Vui lòng cung cấp mã đặt vé và danh sách ghế cần soát.");
        }

        Detail detail = loadDetailOrThrow(request.bookingCode(), cinemaScope);
        Summary summary = detail.summary();
        LocalDateTime now = nowVietnam();
        if (summary.endsAt().isBefore(now)) {
            throw new BusinessException(ErrorCode.BOOKING_EXPIRED);
        }

        Map<String, SeatItem> seatsByCode = new LinkedHashMap<>();
        for (SeatItem item : detail.seats()) {
            seatsByCode.put(item.seatCode().toUpperCase(Locale.ROOT), item);
        }

        Set<String> normalizedCodes = new LinkedHashSet<>();
        for (String rawSeatCode : request.seatCodes()) {
            if (rawSeatCode == null || rawSeatCode.isBlank()) {
                throw new BusinessException(ErrorCode.INVALID_REQUEST, "Mã ghế không hợp lệ.");
            }
            normalizedCodes.add(rawSeatCode.trim().toUpperCase(Locale.ROOT));
        }

        List<SeatItem> targetSeats = new ArrayList<>();
        for (String code : normalizedCodes) {
            SeatItem seat = seatsByCode.get(code);
            if (seat == null) {
                throw new BusinessException(ErrorCode.INVALID_REQUEST,
                        "Ghế " + code + " không thuộc đơn đặt vé " + summary.bookingCode() + ".");
            }
            if (seat.checkedInAt() != null) {
                throw buildAlreadyCheckedInException(seat);
            }
            targetSeats.add(seat);
        }

        for (SeatItem seat : targetSeats) {
            int updated = repository.checkInSeatAtomically(
                    seat.showtimeSeatId(), summary.id(), principal.getId(), now);
            if (updated == 0) {
                throw new BusinessException(ErrorCode.TICKET_SEAT_ALREADY_CHECKED_IN,
                        "Ghế " + seat.seatCode() + " đã được soát vào rạp trước đó.");
            }
        }

        List<String> checkedSeatCodes = targetSeats.stream().map(SeatItem::seatCode).toList();
        String checkerName = repository.findUserDisplayName(principal.getId())
                .filter(name -> !name.isBlank())
                .orElse(principal.getUsername());
        int alreadyChecked = (int) detail.seats().stream()
                .filter(s -> s.checkedInAt() != null).count();

        log.info("AUDIT_TICKET_CHECKIN bookingCode={} seats={} staffId={} staffUsername={} "
                        + "cinemaId={} checkedInAt={}",
                summary.bookingCode(), checkedSeatCodes, principal.getId(),
                principal.getUsername(), summary.cinemaId(), now);

        return new TicketCheckinResponse(
                summary.bookingCode(),
                checkedSeatCodes,
                now,
                checkerName,
                detail.seats().size(),
                alreadyChecked + checkedSeatCodes.size());
    }

    /** Admin tra cứu lịch sử in lại vé và các cảnh báo thao tác bất thường. */
    @Transactional(readOnly = true)
    public AdminReprintListResponse getAdminReprintLogs(
            CustomUserDetails principal,
            Long cinemaId,
            Long staffId,
            Boolean onlyAlerts,
            Boolean verified,
            String keyword,
            int page,
            int size) {
        requireAdmin(principal);
        if (page < 0 || size < 1 || size > 100) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    "page phải từ 0 và size phải từ 1 đến 100.");
        }
        LocalDateTime now = nowVietnam();
        LocalDateTime dayStart = now.toLocalDate().atStartOfDay();
        var logs = repository.findReprintLogs(
                cinemaId, staffId, onlyAlerts, verified, keyword, page, size);
        var summaryCounts = repository.countReprintSummary(
                cinemaId, dayStart, dayStart.plusDays(1), STAFF_DAILY_REPRINT_ALERT_THRESHOLD);
        return new AdminReprintListResponse(
                PageResponse.from(logs.map(this::toAdminReprintItem)),
                new SummaryCounts(
                        summaryCounts.totalReprints(),
                        summaryCounts.unverifiedAlerts(),
                        summaryCounts.flaggedStaffToday()),
                STAFF_DAILY_REPRINT_ALERT_THRESHOLD,
                BOOKING_REPRINT_ALERT_THRESHOLD,
                now,
                AppConstants.ZONE.getId());
    }

    /** Admin đánh dấu đã xác minh cảnh báo in lại vé với nhân viên hoặc chủ vé. */
    @Transactional
    public AdminReprintItem verifyReprintLog(
            CustomUserDetails principal, long reprintId, VerifyReprintRequest request) {
        requireAdmin(principal);
        repository.findReprintLogById(reprintId)
                .orElseThrow(() -> new BusinessException(ErrorCode.REPRINT_LOG_NOT_FOUND));
        String note = request != null && request.note() != null && !request.note().isBlank()
                ? request.note().trim()
                : null;
        if (note != null && note.length() > MAX_REASON_DETAIL_LENGTH) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    "Ghi chú xác minh tối đa " + MAX_REASON_DETAIL_LENGTH + " ký tự.");
        }
        LocalDateTime now = nowVietnam();
        int updated = repository.markReprintVerified(reprintId, principal.getId(), now, note);
        if (updated == 0) {
            throw new BusinessException(ErrorCode.REPRINT_LOG_NOT_FOUND);
        }
        log.info("AUDIT_REPRINT_VERIFIED reprintId={} adminId={} adminUsername={} verifiedAt={}",
                reprintId, principal.getId(), principal.getUsername(), now);
        return repository.findReprintLogById(reprintId)
                .map(this::toAdminReprintItem)
                .orElseThrow(() -> new BusinessException(ErrorCode.REPRINT_LOG_NOT_FOUND));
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
        return resolveQrCode(qrCode, cinemaScope).map(QrResolution::detail);
    }

    private Optional<QrResolution> resolveQrCode(String qrCode, Long cinemaScope) {
        Optional<Detail> bookingCodeMatch = repository.findDetailByCode(qrCode, cinemaScope);
        if (bookingCodeMatch.isPresent()) {
            return Optional.of(new QrResolution(bookingCodeMatch.get(), null));
        }

        int seatSeparator = qrCode.lastIndexOf('-');
        if (seatSeparator <= 0 || seatSeparator == qrCode.length() - 1) {
            return Optional.empty();
        }

        String bookingCode = qrCode.substring(0, seatSeparator);
        String seatCode = qrCode.substring(seatSeparator + 1);
        return repository.findDetailByCode(bookingCode, cinemaScope)
                .flatMap(detail -> detail.seats().stream()
                        .filter(seat -> seat.seatCode().equalsIgnoreCase(seatCode))
                        .findFirst()
                        .map(matchedSeat -> new QrResolution(detail, matchedSeat.seatCode())));
    }

    private record QrResolution(Detail detail, String scannedSeatCode) {
    }

    private void requireAdmin(CustomUserDetails principal) {
        if (principal == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        if (principal.getRole() != Role.ADMIN) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
    }

    private ReprintReasonCode parseReasonCode(String rawCode) {
        if (rawCode == null || rawCode.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    "Vui lòng chọn lý do in lại vé.");
        }
        try {
            return ReprintReasonCode.valueOf(rawCode.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    "Mã lý do in lại không hợp lệ.");
        }
    }

    private String normalizeReasonDetail(ReprintReasonCode reasonCode, String rawDetail) {
        String trimmed = rawDetail != null ? rawDetail.trim() : null;
        if (trimmed != null && trimmed.isEmpty()) {
            trimmed = null;
        }
        if (reasonCode == ReprintReasonCode.KHAC
                && (trimmed == null || trimmed.length() < MIN_OTHER_REASON_LENGTH)) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    "Với lý do Khác, vui lòng nhập mô tả tối thiểu "
                            + MIN_OTHER_REASON_LENGTH + " ký tự.");
        }
        if (trimmed != null && trimmed.length() > MAX_REASON_DETAIL_LENGTH) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST,
                    "Ghi chú lý do tối đa " + MAX_REASON_DETAIL_LENGTH + " ký tự.");
        }
        return trimmed;
    }

    private ReprintAlertType resolveAlertType(boolean staffExceeded, boolean bookingExceeded) {
        if (staffExceeded && bookingExceeded) {
            return ReprintAlertType.CA_HAI;
        }
        if (staffExceeded) {
            return ReprintAlertType.NHAN_VIEN_VUOT_NGUONG;
        }
        if (bookingExceeded) {
            return ReprintAlertType.DON_VE_VUOT_NGUONG;
        }
        return null;
    }

    private BusinessException buildAlreadyCheckedInException(SeatItem seat) {
        String timeText = seat.checkedInAt().format(CHECKIN_TIME_FMT);
        String byText = seat.checkedInByName() != null && !seat.checkedInByName().isBlank()
                ? " bởi " + seat.checkedInByName()
                : "";
        return new BusinessException(
                ErrorCode.TICKET_SEAT_ALREADY_CHECKED_IN,
                "Ghế " + seat.seatCode() + " đã được soát vào rạp lúc " + timeText + byText + ".");
    }

    private AdminReprintItem toAdminReprintItem(ReprintLogItem logItem) {
        return new AdminReprintItem(
                logItem.id(),
                logItem.bookingCode(),
                logItem.movieTitle(),
                logItem.showtimeStartsAt(),
                logItem.roomName(),
                logItem.cinemaId(),
                logItem.cinemaName(),
                logItem.seats(),
                logItem.customerName(),
                logItem.customerPhone(),
                logItem.customerEmail(),
                logItem.staffId(),
                logItem.staffUsername(),
                logItem.staffFullName(),
                logItem.reprintNumber(),
                logItem.reasonCode(),
                logItem.reasonDetail(),
                logItem.reprintedAt(),
                logItem.abnormalAlert(),
                logItem.alertType(),
                logItem.verified(),
                logItem.verifiedByName(),
                logItem.verifiedAt(),
                logItem.verifyNote());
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
                summary.collectedAt(),
                summary.printCount());
    }

    private LocalDateTime nowVietnam() {
        return LocalDateTime.ofInstant(clock.instant(), AppConstants.ZONE);
    }
}
