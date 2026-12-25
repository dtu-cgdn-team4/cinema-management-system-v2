package com.cgdn.cinema.modules.ticket;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import javax.imageio.ImageIO;
import com.cgdn.cinema.modules.booking.service.OnlineBookingService.BookingPaidEvent;
import com.cgdn.cinema.modules.ticket.dto.response.MemberTicketDetailResponse;
import com.cgdn.cinema.modules.ticket.dto.response.MemberTicketDetailResponse.Cinema;
import com.cgdn.cinema.modules.ticket.dto.response.MemberTicketDetailResponse.Movie;
import com.cgdn.cinema.modules.ticket.dto.response.MemberTicketDetailResponse.Recipient;
import com.cgdn.cinema.modules.ticket.dto.response.MemberTicketDetailResponse.Room;
import com.cgdn.cinema.modules.ticket.dto.response.MemberTicketDetailResponse.Seat;
import com.cgdn.cinema.modules.ticket.dto.response.MemberTicketDetailResponse.Showtime;
import com.cgdn.cinema.modules.ticket.service.MemberTicketService;
import com.cgdn.cinema.modules.ticket.service.TicketEmailService;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.client.j2se.BufferedImageLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import jakarta.mail.internet.MimePart;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.mail.javamail.JavaMailSender;

class TicketEmailServiceTest {

    private static final String CODE = "CGABCD2345";

    private final JavaMailSender sender = mock(JavaMailSender.class);
    private final MemberTicketService tickets = mock(MemberTicketService.class);

    @Test
    void sendsTheBookingCodeAsAnInlineQrToTheAccountEmail() throws Exception {
        when(sender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        when(tickets.getBooking(1L, CODE)).thenReturn(ticket("Nguyễn <b>An</b>"));
        StaticListableBeanFactory beans = new StaticListableBeanFactory();
        beans.addBean("mailSender", sender);

        new TicketEmailService(beans.getBeanProvider(JavaMailSender.class), tickets, "ve@cinema.test")
                .onBookingPaid(new BookingPaidEvent(1L, CODE));

        ArgumentCaptor<MimeMessage> sent = ArgumentCaptor.forClass(MimeMessage.class);
        verify(sender).send(sent.capture());
        MimeMessage message = sent.getValue();
        message.saveChanges();
        assertThat(message.getAllRecipients()[0]).hasToString("khach1@example.com");
        assertThat(message.getSubject()).isEqualTo("Vé xem phim Phim Test - mã đặt vé " + CODE);

        Map<String, Object> parts = new HashMap<>();
        collect(message, parts);
        assertThat((String) parts.get("text/html"))
                .contains("Nguyễn &lt;b&gt;An&lt;/b&gt;", "cid:ticket-qr", "E06, E07", "19:30, 05/12/2026", "110.000đ")
                .doesNotContain("<b>An</b>");
        assertThat(decodeQr((byte[]) parts.get("<ticket-qr>"))).isEqualTo(CODE);
    }

    @Test
    void skipsSendingWhenSmtpIsNotConfigured() {
        new TicketEmailService(new StaticListableBeanFactory().getBeanProvider(JavaMailSender.class), tickets, "")
                .onBookingPaid(new BookingPaidEvent(1L, CODE));

        verifyNoInteractions(tickets);
    }

    /** Nội dung HTML lưu theo khóa "text/html", ảnh inline lưu theo Content-ID. */
    private static void collect(Part part, Map<String, Object> parts) throws Exception {
        if (part.isMimeType("multipart/*")) {
            Multipart multipart = (Multipart) part.getContent();
            for (int i = 0; i < multipart.getCount(); i++) {
                collect(multipart.getBodyPart(i), parts);
            }
        } else if (part.isMimeType("text/html")) {
            parts.put("text/html", part.getContent());
        } else if (part instanceof MimePart mime && mime.getContentID() != null) {
            try (InputStream in = part.getInputStream()) {
                parts.put(mime.getContentID(), in.readAllBytes());
            }
        }
    }

    private static String decodeQr(byte[] png) throws Exception {
        BufferedImage image = ImageIO.read(new ByteArrayInputStream(png));
        return new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(new BufferedImageLuminanceSource(image))))
                .getText();
    }

    private static MemberTicketDetailResponse ticket(String customerName) {
        LocalDateTime startsAt = LocalDateTime.of(2026, 12, 5, 19, 30);
        return new MemberTicketDetailResponse(CODE, "ONLINE", startsAt.minusDays(1), startsAt.minusDays(1), null,
                "DA_THANH_TOAN", new Movie(1, "Phim Test", null, 120, "P"),
                new Cinema(1, "CG Hải Châu", "1 Lê Duẩn, Đà Nẵng"), new Room(1, "Phòng 01"),
                new Showtime(1, startsAt, startsAt.plusMinutes(120)), 2,
                List.of(new Seat(1, "E", 6, "THUONG", BigDecimal.valueOf(65_000)),
                        new Seat(2, "E", 7, "THUONG", BigDecimal.valueOf(65_000))),
                BigDecimal.valueOf(130_000), BigDecimal.valueOf(20_000), BigDecimal.valueOf(110_000), "VND",
                new Recipient(customerName, "khach1@example.com", "0900000001"), List.of(), startsAt, "Asia/Ho_Chi_Minh");
    }
}
