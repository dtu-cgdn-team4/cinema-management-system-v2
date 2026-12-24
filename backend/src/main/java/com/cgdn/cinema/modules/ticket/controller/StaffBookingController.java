package com.cgdn.cinema.modules.ticket.controller;

import com.cgdn.cinema.common.response.ApiResponse;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.ticket.dto.request.ReprintTicketRequest;
import com.cgdn.cinema.modules.ticket.dto.request.SeatCheckinRequest;
import com.cgdn.cinema.modules.ticket.dto.response.CollectBookingResponse;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingDetailResponse;
import com.cgdn.cinema.modules.ticket.dto.response.StaffBookingListResponse;
import com.cgdn.cinema.modules.ticket.dto.response.TicketCheckinLookupResponse;
import com.cgdn.cinema.modules.ticket.dto.response.TicketCheckinResponse;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PickupStatusFilter;
import com.cgdn.cinema.modules.ticket.service.StaffBookingService;
import com.cgdn.cinema.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.Locale;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** REST API cho nhân viên rạp tra cứu đơn đặt vé, xác nhận nhận vé và xuất vé PDF 80mm. */
@RestController
@RequestMapping("/api/v1/staff/bookings")
@PreAuthorize("hasAnyRole('STAFF', 'ADMIN')")
@Tag(name = "Staff Booking", description = "Quản lý đặt vé, soát vé QR và xuất vé PDF khổ 80mm")
public class StaffBookingController {

    private final StaffBookingService service;

    public StaffBookingController(StaffBookingService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Tra cứu, lọc trạng thái và phân trang danh sách đơn đặt vé theo rạp")
    public ApiResponse<StaffBookingListResponse> getBookings(
            @AuthenticationPrincipal CustomUserDetails principal,
            @RequestParam(name = "keyword", required = false) String keyword,
            @RequestParam(name = "status", defaultValue = "ALL") String status,
            @RequestParam(name = "cinemaId", required = false) Long cinemaId,
            @RequestParam(name = "paidDate", required = false) LocalDate paidDate,
            @RequestParam(name = "showtimeDate", required = false) LocalDate showtimeDate,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "10") int size) {
        return ApiResponse.success(
                service.getBookings(
                        principal, keyword, parseStatusFilter(status), cinemaId,
                        paidDate, showtimeDate, page, size));
    }

    @GetMapping("/checkin/lookup")
    @PreAuthorize("hasRole('STAFF')")
    @Operation(summary = "Tra cứu mã QR và trạng thái soát vé từng ghế trước khi vào rạp")
    public ApiResponse<TicketCheckinLookupResponse> lookupCheckinByQr(
            @AuthenticationPrincipal CustomUserDetails principal,
            @RequestParam("code") String code) {
        return ApiResponse.success(service.lookupCheckinByQr(principal, code));
    }

    @PostMapping("/checkin")
    @PreAuthorize("hasRole('STAFF')")
    @Operation(summary = "Xác nhận soát vé vào rạp 1 lần dùng theo từng ghế")
    public ApiResponse<TicketCheckinResponse> checkInSeats(
            @AuthenticationPrincipal CustomUserDetails principal,
            @Valid @RequestBody SeatCheckinRequest request) {
        return ApiResponse.success("Soát vé vào rạp thành công",
                service.checkInSeats(principal, request));
    }

    @GetMapping("/{bookingCode}")
    @Operation(summary = "Xem chi tiết đơn đặt vé để đối chiếu QR và xem trước vé PDF")
    public ApiResponse<StaffBookingDetailResponse> getBookingDetail(
            @AuthenticationPrincipal CustomUserDetails principal,
            @PathVariable("bookingCode") String bookingCode,
            @RequestParam(name = "source", required = false) String source) {
        return ApiResponse.success(service.getBookingDetail(principal, bookingCode, source));
    }

    @PostMapping("/{bookingCode}/collect")
    @PreAuthorize("hasRole('STAFF')")
    @Operation(summary = "Xác nhận khách đã nhận vé tại quầy (hỗ trợ Idempotency-Key, chặn nhận trùng và vé quá hạn)")
    public ApiResponse<CollectBookingResponse> collectBooking(
            @AuthenticationPrincipal CustomUserDetails principal,
            @PathVariable("bookingCode") String bookingCode,
            @RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey) {
        return ApiResponse.success(
                "Xác nhận nhận vé thành công",
                service.collectBooking(principal, bookingCode, idempotencyKey));
    }

    @GetMapping("/{bookingCode}/pdf")
    @PreAuthorize("hasRole('STAFF')")
    @Operation(summary = "Xuất file PDF vé xem phim khổ nhiệt 80mm (tách mỗi ghế 1 trang)")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
            responseCode = "200",
            description = "File PDF vé xem phim khổ nhiệt 80mm",
            content = @Content(
                    mediaType = MediaType.APPLICATION_PDF_VALUE,
                    schema = @Schema(type = "string", format = "binary")))
    public ResponseEntity<byte[]> exportBookingPdf(
            @AuthenticationPrincipal CustomUserDetails principal,
            @PathVariable("bookingCode") String bookingCode) {
        byte[] pdfBytes = service.exportBookingPdf(principal, bookingCode);
        String safeCode = bookingCode.trim().replaceAll("[^a-zA-Z0-9_-]", "");
        String filename = "ve-" + (safeCode.isEmpty() ? "ticket" : safeCode) + ".pdf";

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.inline().filename(filename).build());
        headers.setCacheControl(CacheControl.noStore());
        return ResponseEntity.ok().headers(headers).body(pdfBytes);
    }

    @PostMapping("/{bookingCode}/reprint-pdf")
    @PreAuthorize("hasRole('STAFF')")
    @Operation(summary = "In lại vé PDF 80mm có lý do bắt buộc và ghi nhận lịch sử cảnh báo")
    public ResponseEntity<byte[]> reprintBookingPdf(
            @AuthenticationPrincipal CustomUserDetails principal,
            @PathVariable("bookingCode") String bookingCode,
            @Valid @RequestBody ReprintTicketRequest request) {
        byte[] pdfBytes = service.reprintBookingPdf(principal, bookingCode, request);
        String safeCode = bookingCode.trim().replaceAll("[^a-zA-Z0-9_-]", "");
        String filename = "ve-reprint-" + (safeCode.isEmpty() ? "ticket" : safeCode) + ".pdf";

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.inline().filename(filename).build());
        headers.setCacheControl(CacheControl.noStore());
        return ResponseEntity.ok().headers(headers).body(pdfBytes);
    }

    private PickupStatusFilter parseStatusFilter(String raw) {
        if (raw == null || raw.isBlank()) {
            return PickupStatusFilter.ALL;
        }
        try {
            return PickupStatusFilter.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    "Trạng thái lọc phải là ALL, PENDING, COLLECTED hoặc EXPIRED.");
        }
    }
}
