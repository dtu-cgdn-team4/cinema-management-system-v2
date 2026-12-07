package com.cgdn.cinema.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/** Bật @Async, dùng cho gửi email vé QR sau khi đơn đã commit (TicketEmailService). */
@Configuration
@EnableAsync
public class AsyncConfig {
}
