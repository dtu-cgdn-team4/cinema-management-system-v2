import apiClient from '../../../services/apiClient';

// showtimeId và id order PayPal lấy từ URL: mã hóa để link có "../" không đổi được endpoint mà request (kèm JWT) gọi tới
const seg = encodeURIComponent;

/**
 * Chốt giá ghế đang giữ và khuyến mãi (Q&A #25, #57); gọi lại khi khách nhập mã khác. Trả tổng tiền, tiền giảm,
 * số tiền phải trả và khuyến mãi đang áp dụng.
 */
export const confirmBooking = (showtimeId, promotionCode) =>
  apiClient.post(`/showtimes/${seg(showtimeId)}/bookings/confirm`, { promotionCode });

/** Tạo giao dịch PAYPAL hoặc VNPAY; frontend chuyển khách tới `paymentUrl`. */
export const createPayment = (showtimeId, { method, promotionCode }) =>
  apiClient.post(`/showtimes/${seg(showtimeId)}/payments`, { method, promotionCode });

/** PayPal đưa khách về kèm `token` (id order): backend trừ tiền rồi tạo đơn. */
export const capturePayPal = (orderId) => apiClient.post(`/payments/paypal/${seg(orderId)}/capture`);

/** Gửi nguyên bộ tham số VNPAY gắn vào Return URL để backend kiểm chữ ký và tạo đơn. */
export const confirmVnPay = (params) => apiClient.get('/payments/vnpay/return', { params });
