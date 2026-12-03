package com.cgdn.cinema.infrastructure.export;

import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Detail;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.PaymentItem;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.SeatItem;
import com.cgdn.cinema.modules.ticket.repository.StaffBookingReadModel.Summary;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.Image;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/** Xuất file PDF vé xem phim khổ nhiệt 80mm, tách mỗi ghế thành một trang vé riêng biệt. */
@Slf4j
@Component
public class ThermalTicketPdfExporter {

    private static final float THERMAL_80MM_WIDTH_PT = 226.77f;
    private static final float THERMAL_TICKET_HEIGHT_PT = 455f;
    private static final int QR_PIXEL_SIZE = 180;
    private static final float QR_DISPLAY_PT = 72f;
    private static final DateTimeFormatter SHOWTIME_FMT =
            DateTimeFormatter.ofPattern("HH:mm - dd/MM/yyyy");
    private static final Locale VI_LOCALE = Locale.forLanguageTag("vi-VN");
    private static final Color MUTED_GRAY = new Color(90, 96, 110);
    private static final Color BORDER_GRAY = new Color(210, 214, 222);
    private static final Color SEAT_BG = new Color(245, 246, 250);

    private final byte[] regularFontBytes;
    private final byte[] boldFontBytes;

    public ThermalTicketPdfExporter() {
        this.regularFontBytes = loadFont("fonts/DejaVuSans.ttf");
        this.boldFontBytes = loadFont("fonts/DejaVuSans-Bold.ttf");
    }

    /** Sinh PDF khổ 80mm cho đơn đặt vé; mỗi ghế trong đơn là một trang vé riêng. */
    public byte[] export(Detail detail) {
        if (detail == null || detail.seats().isEmpty()) {
            throw new BusinessException(ErrorCode.PDF_EXPORT_FAILED);
        }
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Rectangle pageSize = new Rectangle(THERMAL_80MM_WIDTH_PT, THERMAL_TICKET_HEIGHT_PT);
            try (Document document = new Document(pageSize, 12f, 12f, 14f, 14f)) {
                PdfWriter.getInstance(document, out);
                document.open();

                BaseFont regularBase = BaseFont.createFont("DejaVuSans.ttf", BaseFont.IDENTITY_H,
                        BaseFont.EMBEDDED, false, regularFontBytes, null);
                BaseFont boldBase = BaseFont.createFont("DejaVuSans-Bold.ttf", BaseFont.IDENTITY_H,
                        BaseFont.EMBEDDED, false, boldFontBytes, null);
                TicketFonts fonts = new TicketFonts(
                        new Font(boldBase, 10f),
                        new Font(regularBase, 7f, Font.NORMAL, MUTED_GRAY),
                        new Font(boldBase, 9f),
                        new Font(regularBase, 7.5f, Font.NORMAL, MUTED_GRAY),
                        new Font(boldBase, 7.5f),
                        new Font(boldBase, 16f),
                        new Font(regularBase, 7f));

                List<SeatItem> seats = detail.seats();
                int totalSeats = seats.size();
                for (int i = 0; i < totalSeats; i++) {
                    if (i > 0) {
                        document.newPage();
                    }
                    renderTicketPage(document, detail, seats.get(i), i + 1, totalSeats, fonts);
                }
            }
            return out.toByteArray();
        } catch (BusinessException ex) {
            throw ex;
        } catch (DocumentException | IOException | WriterException ex) {
            log.error("Failed to export thermal PDF for booking {}",
                    detail.summary() != null ? detail.summary().bookingCode() : "unknown", ex);
            throw new BusinessException(ErrorCode.PDF_EXPORT_FAILED);
        }
    }

    private void renderTicketPage(
            Document document,
            Detail detail,
            SeatItem seat,
            int index,
            int totalSeats,
            TicketFonts fonts) throws DocumentException, IOException, WriterException {
        Summary summary = detail.summary();
        addCenteredParagraph(document,
                safeText(summary.cinemaName(), "RẠP CHIẾU PHIM").toUpperCase(VI_LOCALE),
                fonts.cinemaName(), 2f);
        if (summary.cinemaAddress() != null && !summary.cinemaAddress().isBlank()) {
            addCenteredParagraph(document, summary.cinemaAddress().trim(), fonts.subtitle(), 6f);
        }

        addDivider(document);
        addCenteredParagraph(document, "VÉ XEM PHIM / MOVIE TICKET", fonts.sectionTitle(), 6f);

        PdfPTable infoTable = new PdfPTable(new float[]{1.05f, 1.55f});
        infoTable.setWidthPercentage(100f);
        infoTable.setSpacingAfter(8f);
        addRow(infoTable, "Phim:", safeText(summary.movieTitle(), "-"), fonts);
        addRow(infoTable, "Phòng chiếu:", safeText(summary.roomName(), "-"), fonts);
        addRow(infoTable, "Suất chiếu:",
                summary.startsAt() != null ? summary.startsAt().format(SHOWTIME_FMT) : "-", fonts);
        addRow(infoTable, "Mã đặt vé:", safeText(summary.bookingCode(), "-"), fonts);
        addRow(infoTable, "Khách hàng:", safeText(summary.customerName(), "Khách vãng lai"), fonts);
        addRow(infoTable, "Số điện thoại:", safeText(summary.customerPhone(), "-"), fonts);
        addRow(infoTable, "Kênh / Thanh toán:", formatPaymentChannel(summary, detail.payments()), fonts);
        addRow(infoTable,
                String.format("Giá vé (Vé %d/%d):", index, totalSeats),
                formatVnd(resolveSeatPrice(seat, summary.totalAmount(), totalSeats)),
                fonts);
        document.add(infoTable);

        PdfPTable seatBox = new PdfPTable(1);
        seatBox.setWidthPercentage(100f);
        seatBox.setSpacingAfter(8f);
        PdfPCell seatCell = new PdfPCell();
        seatCell.setBackgroundColor(SEAT_BG);
        seatCell.setBorderColor(BORDER_GRAY);
        seatCell.setBorderWidth(0.8f);
        seatCell.setPaddingTop(6f);
        seatCell.setPaddingBottom(8f);
        seatCell.setHorizontalAlignment(Element.ALIGN_CENTER);

        Paragraph seatLabel = new Paragraph("SỐ GHẾ / SEAT", fonts.subtitle());
        seatLabel.setAlignment(Element.ALIGN_CENTER);
        seatLabel.setSpacingAfter(2f);
        seatCell.addElement(seatLabel);

        Paragraph seatValue = new Paragraph(seat.seatCode(), fonts.seatCode());
        seatValue.setAlignment(Element.ALIGN_CENTER);
        seatCell.addElement(seatValue);
        seatBox.addCell(seatCell);
        document.add(seatBox);

        String perSeatTicketCode = summary.bookingCode() + "-" + seat.seatCode();
        Image qrImage = Image.getInstance(generateQrPng(perSeatTicketCode));
        qrImage.scaleAbsolute(QR_DISPLAY_PT, QR_DISPLAY_PT);
        qrImage.setAlignment(Element.ALIGN_CENTER);
        document.add(qrImage);

        Paragraph codeFooter = new Paragraph(perSeatTicketCode, fonts.codeFooter());
        codeFooter.setAlignment(Element.ALIGN_CENTER);
        codeFooter.setSpacingBefore(4f);
        document.add(codeFooter);
    }

    private void addCenteredParagraph(
            Document document, String text, Font font, float spacingAfter)
            throws DocumentException {
        Paragraph p = new Paragraph(text, font);
        p.setAlignment(Element.ALIGN_CENTER);
        p.setSpacingAfter(spacingAfter);
        document.add(p);
    }

    private void addDivider(Document document) throws DocumentException {
        PdfPTable line = new PdfPTable(1);
        line.setWidthPercentage(100f);
        line.setSpacingBefore(2f);
        line.setSpacingAfter(6f);
        PdfPCell cell = new PdfPCell();
        cell.setBorder(Rectangle.BOTTOM);
        cell.setBorderColor(BORDER_GRAY);
        cell.setBorderWidth(0.75f);
        cell.setFixedHeight(1f);
        line.addCell(cell);
        document.add(line);
    }

    private void addRow(PdfPTable table, String label, String value, TicketFonts fonts) {
        PdfPCell left = new PdfPCell(new Phrase(label, fonts.label()));
        left.setBorder(Rectangle.NO_BORDER);
        left.setPadding(2.2f);
        left.setHorizontalAlignment(Element.ALIGN_LEFT);

        PdfPCell right = new PdfPCell(new Phrase(value, fonts.value()));
        right.setBorder(Rectangle.NO_BORDER);
        right.setPadding(2.2f);
        right.setHorizontalAlignment(Element.ALIGN_RIGHT);

        table.addCell(left);
        table.addCell(right);
    }

    private byte[] generateQrPng(String content) throws WriterException, IOException {
        QRCodeWriter writer = new QRCodeWriter();
        Map<EncodeHintType, Object> hints = Map.of(
                EncodeHintType.CHARACTER_SET, "UTF-8",
                EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M,
                EncodeHintType.MARGIN, 1);
        BitMatrix matrix = writer.encode(
                content, BarcodeFormat.QR_CODE, QR_PIXEL_SIZE, QR_PIXEL_SIZE, hints);
        try (ByteArrayOutputStream qrOut = new ByteArrayOutputStream()) {
            MatrixToImageWriter.writeToStream(matrix, "PNG", qrOut);
            return qrOut.toByteArray();
        }
    }

    private BigDecimal resolveSeatPrice(SeatItem seat, BigDecimal totalAmount, int totalSeats) {
        if (seat.price() != null) {
            return seat.price();
        }
        if (totalAmount == null || totalSeats <= 0) {
            return BigDecimal.ZERO;
        }
        return totalAmount.divide(BigDecimal.valueOf(totalSeats), 0, RoundingMode.HALF_UP);
    }

    private String formatPaymentChannel(Summary summary, List<PaymentItem> payments) {
        String channel = safeText(summary.channel(), "-");
        if (payments == null || payments.isEmpty()) {
            return channel;
        }
        String method = payments.get(payments.size() - 1).method();
        return method != null && !method.isBlank() ? channel + " • " + method : channel;
    }

    private String formatVnd(BigDecimal amount) {
        NumberFormat formatter = NumberFormat.getIntegerInstance(VI_LOCALE);
        return formatter.format(amount != null ? amount : BigDecimal.ZERO) + " đ";
    }

    private String safeText(String value, String fallback) {
        return value != null && !value.isBlank() ? value.trim() : fallback;
    }

    private byte[] loadFont(String classpathLocation) {
        try (InputStream is = new ClassPathResource(classpathLocation).getInputStream()) {
            return is.readAllBytes();
        } catch (IOException ex) {
            throw new IllegalStateException("Missing font resource: " + classpathLocation, ex);
        }
    }

    private record TicketFonts(
            Font cinemaName,
            Font subtitle,
            Font sectionTitle,
            Font label,
            Font value,
            Font seatCode,
            Font codeFooter) {
    }
}
