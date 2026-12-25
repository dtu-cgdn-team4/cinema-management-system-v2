package com.cgdn.cinema.common.constants;

import java.time.ZoneId;

public final class AppConstants {

    /** Múi giờ nghiệp vụ: lịch chiếu, hạn giữ ghế, doanh thu. */
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    /** Cột trang_thai (xóa mềm): 1 đang hoạt động, 2 đã xóa. */
    public static final int STATUS_ACTIVE = 1;

    /** Số ghế tối đa mỗi lần đặt (Q&A #33). */
    public static final int MAX_SEATS_PER_BOOKING = 8;

    /** Thời gian giữ ghế chờ thanh toán, tính theo giờ server (Q&A #21, #33). */
    public static final int SEAT_HOLD_MINUTES = 10;

    /** Thời gian dọn phòng cộng thêm sau mỗi suất chiếu (phút). */
    public static final int CLEANING_BUFFER_MINUTES = 15;
    /** Số tiền tối thiểu cho một giao dịch online: VNPAY nhận từ 5.000đ. */
    public static final long MIN_ONLINE_PAYMENT = 5_000;

    /** 10.000đ = 1 điểm (Q&A #36), tính trên tiền thực trả và làm tròn xuống (chốt 04/12/2026). */
    public static final long VND_PER_POINT = 10_000;

    private AppConstants() {
    }
}
