package com.cgdn.cinema.common.enums;

/** Trạng thái giao dịch (cột thanh_toan.trang_thai_thanh_toan). */
public enum PaymentStatus {
    /** Khách đã bấm thanh toán, cổng chưa báo kết quả; chưa có đơn. */
    CHO_THANH_TOAN,
    /** Đã thu tiền và tạo đơn. */
    THANH_CONG,
    /** Cổng báo không thành công; khách thanh toán lại được trong hạn giữ ghế. */
    THAT_BAI,
    /** VNPAY đã thu tiền nhưng ghế đã bị nhả hoặc đổi, chưa tạo được đơn: cần người xử lý. */
    CAN_DOI_SOAT
}
