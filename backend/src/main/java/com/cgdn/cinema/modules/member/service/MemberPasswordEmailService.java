package com.cgdn.cinema.modules.member.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Service
public class MemberPasswordEmailService {

    private final ObjectProvider<JavaMailSender> senderProvider;
    private final String from;

    public MemberPasswordEmailService(ObjectProvider<JavaMailSender> senderProvider,
                                       @Value("${app.mail.from:}") String from) {
        this.senderProvider = senderProvider;
        this.from = from;
    }

    public void sendTemporaryPassword(String recipient, String fullName, String temporaryPassword) {
        JavaMailSender sender = senderProvider.getIfAvailable();
        if (sender == null || from.isBlank()) {
            throw new IllegalStateException("SMTP chưa được cấu hình để gửi mật khẩu tạm.");
        }
        try {
            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, false, "UTF-8");
            helper.setFrom(from);
            helper.setTo(recipient);
            helper.setSubject("Mật khẩu tạm thời cho tài khoản Galaxy Cinema");
            helper.setText("Xin chào " + fullName + ",\n\n"
                    + "Mật khẩu tạm thời của bạn là: " + temporaryPassword + "\n"
                    + "Vui lòng đăng nhập và đổi mật khẩu ngay sau khi nhận được email này.\n", false);
            sender.send(message);
        } catch (MessagingException | MailException exception) {
            throw new IllegalStateException("Không gửi được email mật khẩu tạm.", exception);
        }
    }
}
