package com.cgdn.cinema.infrastructure.export;

import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Detail;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PaymentItem;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.SeatItem;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Summary;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ThermalTicketPdfExporterTest {

    private final ThermalTicketPdfExporter exporter = new ThermalTicketPdfExporter();

    @Test
    void exportsOnePagePerSeatAt80mmThermalWidthWithValidPdfHeader() throws Exception {
        Summary summary = new Summary(
                1L,
                "VE-20261125-01",
                "ONLINE",
                "Nguyễn Văn An",
                "0905 123 456",
                10L,
                "Đào, Phở và Piano",
                20L,
                LocalDateTime.of(2026, 11, 25, 19, 30),
                LocalDateTime.of(2026, 11, 25, 21, 30),
                3L,
                "Phòng 03",
                3L,
                "Lumière Đà Nẵng Center",
                "910A Ngô Quyền, Đà Nẵng",
                List.of("F5", "F6"),
                BigDecimal.valueOf(180000),
                LocalDateTime.of(2026, 11, 25, 10, 0),
                null);
        Detail detail = new Detail(
                summary,
                "an@example.test",
                BigDecimal.valueOf(180000),
                BigDecimal.ZERO,
                List.of(
                        new SeatItem(1L, "F", 5, "F5", "VIP", BigDecimal.valueOf(90000)),
                        new SeatItem(2L, "F", 6, "F6", "VIP", BigDecimal.valueOf(90000))),
                List.of(new PaymentItem(
                        "PAYPAL",
                        BigDecimal.valueOf(180000),
                        "TXN-1",
                        "THANH_CONG",
                        LocalDateTime.of(2026, 11, 25, 10, 0))));

        byte[] pdfBytes = exporter.export(detail);

        assertThat(new String(pdfBytes, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");
        try (PdfReader reader = new PdfReader(pdfBytes)) {
            assertThat(reader.getNumberOfPages()).isEqualTo(2);
            assertThat(reader.getPageSize(1).getWidth()).isBetween(225f, 228f);
            assertThat(reader.getPageSize(2).getWidth()).isBetween(225f, 228f);
        }

        byte[] reprintPdf = exporter.export(detail, 2);
        try (PdfReader reader = new PdfReader(reprintPdf)) {
            assertThat(reader.getNumberOfPages()).isEqualTo(2);
            String page1Text = new PdfTextExtractor(reader).getTextFromPage(1);
            assertThat(page1Text).contains("BẢN IN LẠI LẦN 2");
        }
    }

    @Test
    void keepsOnePagePerSeatWithLongVietnameseAddressAndLongMovieTitle() throws Exception {
        Summary summary = new Summary(
                2L,
                "GLX-0411-2826",
                "ONLINE",
                "Nguyễn Thị Thanh Hằng",
                "0988777888",
                11L,
                "Doraemon: Nobita và Bản Giao Hưởng Địa Cầu",
                21L,
                LocalDateTime.of(2026, 11, 25, 20, 15),
                LocalDateTime.of(2026, 11, 25, 22, 30),
                1L,
                "Cinema 01 (2D Standard)",
                1L,
                "Lumière Landmark 81",
                "Tầng B1, TTTM Vincom Center Landmark 81, 720A Điện Biên Phủ, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh",
                List.of("A1", "A2"),
                BigDecimal.valueOf(320000),
                LocalDateTime.of(2026, 11, 25, 10, 0),
                null);
        Detail detail = new Detail(
                summary,
                "hang@example.test",
                BigDecimal.valueOf(320000),
                BigDecimal.ZERO,
                List.of(
                        new SeatItem(1L, "A", 1, "A1", "THUONG", BigDecimal.valueOf(160000)),
                        new SeatItem(2L, "A", 2, "A2", "THUONG", BigDecimal.valueOf(160000))),
                List.of(new PaymentItem(
                        "PAYPAL",
                        BigDecimal.valueOf(320000),
                        "TXN-2",
                        "THANH_CONG",
                        LocalDateTime.of(2026, 11, 25, 10, 0))));

        byte[] pdfBytes = exporter.export(detail);

        try (PdfReader reader = new PdfReader(pdfBytes)) {
            assertThat(reader.getNumberOfPages()).isEqualTo(2);
        }

        byte[] longReprintPdf = exporter.export(detail, 2);
        try (PdfReader reader = new PdfReader(longReprintPdf)) {
            assertThat(reader.getNumberOfPages()).isEqualTo(2);
            assertThat(new PdfTextExtractor(reader).getTextFromPage(1))
                    .contains("BẢN IN LẠI LẦN 2");
        }
    }

    @Test
    void rejectsEmptySeatList() {
        Summary summary = new Summary(
                1L, "VE-EMPTY", "TAI_QUAY", null, null,
                10L, "Mai", 20L,
                LocalDateTime.of(2026, 11, 25, 20, 0),
                LocalDateTime.of(2026, 11, 25, 22, 15),
                1L, "Phòng 01", 1L, "Lumière Landmark 81", "TP. HCM",
                List.of(), BigDecimal.ZERO, LocalDateTime.of(2026, 11, 25, 10, 0), null);
        Detail detail = new Detail(summary, null, BigDecimal.ZERO, BigDecimal.ZERO, List.of(), List.of());

        assertThatThrownBy(() -> exporter.export(detail))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.PDF_EXPORT_FAILED);
    }
}
