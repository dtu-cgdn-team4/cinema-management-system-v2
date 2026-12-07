package com.cgdn.cinema.modules.ticket.service;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.stream.Collectors;
import com.cgdn.cinema.infrastructure.export.QrCodes;
import com.cgdn.cinema.modules.booking.service.OnlineBookingService.BookingPaidEvent;
import com.cgdn.cinema.modules.ticket.dto.response.MemberTicketDetailResponse;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.util.HtmlUtils;

/**
 * Gửi mã đặt vé và vé QR tới email tài khoản đặt vé (#31) sau khi đơn online đã commit. QR chứa mã đặt vé, nhân viên
 * quét để tra đơn như QR trong trang chi tiết vé.
 */
@Slf4j
@Service
public class TicketEmailService {

    private static final String QR_CID = "ticket-qr";
    private static final int QR_SIZE_PX = 240;
    private static final DateTimeFormatter SHOWTIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm, dd/MM/yyyy");
    private static final Locale VI = Locale.forLanguageTag("vi-VN");

    private final ObjectProvider<JavaMailSender> mailSender;
    private final MemberTicketService ticketService;
    private final String from;

    public TicketEmailService(ObjectProvider<JavaMailSender> mailSender, MemberTicketService ticketService,
                              @Value("${app.mail.from:}") String from) {
        this.mailSender = mailSender;
        this.ticketService = ticketService;
        this.from = from;
    }

    /** Chạy ngoài luồng thanh toán: SMTP chậm hay lỗi không ảnh hưởng đơn, vé vẫn có trong lịch sử vé (#15). */
    // ponytail: SMTP lỗi thì chỉ ghi log, không gửi lại; thêm hàng đợi gửi lại khi cần
    @Async
    @TransactionalEventListener
    public void onBookingPaid(BookingPaidEvent event) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null || from.isBlank()) {
            log.warn("Chưa cấu hình SMTP (MAIL_USERNAME), không gửi email vé {}", event.bookingCode());
            return;
        }
        try {
            sender.send(buildMessage(sender, ticketService.getBooking(event.userId(), event.bookingCode())));
        } catch (MessagingException | RuntimeException ex) {
            log.error("Gửi email vé {} thất bại", event.bookingCode(), ex);
        }
    }

    private MimeMessage buildMessage(JavaMailSender sender, MemberTicketDetailResponse ticket)
            throws MessagingException {
        MimeMessage message = sender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
        helper.setFrom(from);
        helper.setTo(ticket.recipient().email());
        helper.setSubject("Vé xem phim " + ticket.movie().title() + " - mã đặt vé " + ticket.bookingCode());
        helper.setText(html(ticket), true);
        helper.addInline(QR_CID, new ByteArrayResource(QrCodes.png(ticket.bookingCode(), QR_SIZE_PX)), "image/png");
        return message;
    }

    private static String html(MemberTicketDetailResponse ticket) {
        String seats = ticket.seats().stream()
                .map(seat -> seat.rowName() + "%02d".formatted(seat.number()))
                .collect(Collectors.joining(", "));
        return """
                <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#111">
                  <h2>Đặt vé thành công</h2>
                  <p>Xin chào %s, đưa mã QR này cho nhân viên tại rạp để nhận vé.</p>
                  <p style="text-align:center"><img src="cid:%s" alt="QR %s" width="%d" height="%d"></p>
                  <p style="text-align:center;font-size:22px;font-weight:bold;letter-spacing:3px">%s</p>
                  <table cellpadding="6" style="width:100%%;border-collapse:collapse">
                    <tr><td>Phim</td><td><b>%s</b></td></tr>
                    <tr><td>Rạp</td><td>%s<br><small>%s</small></td></tr>
                    <tr><td>Phòng</td><td>%s</td></tr>
                    <tr><td>Suất chiếu</td><td>%s</td></tr>
                    <tr><td>Ghế</td><td>%s</td></tr>
                    <tr><td>Thành tiền</td><td>%s</td></tr>
                  </table>
                </div>
                """.formatted(
                escape(ticket.recipient().name()), QR_CID, ticket.bookingCode(), QR_SIZE_PX, QR_SIZE_PX,
                ticket.bookingCode(), escape(ticket.movie().title()), escape(ticket.cinema().name()),
                escape(ticket.cinema().address()), escape(ticket.room().name()),
                ticket.showtime().startsAt().format(SHOWTIME_FORMAT), escape(seats), vnd(ticket.totalAmount()));
    }

    private static String escape(String text) {
        return text == null ? "" : HtmlUtils.htmlEscape(text, "UTF-8");
    }

    private static String vnd(BigDecimal amount) {
        return NumberFormat.getIntegerInstance(VI).format(amount) + "đ";
    }
}
