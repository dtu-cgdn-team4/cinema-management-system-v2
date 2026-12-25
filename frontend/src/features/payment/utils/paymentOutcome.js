/**
 * Việc cần làm sau khi cổng thanh toán đưa khách về, từ PaymentResultResponse hoặc lỗi của API xác nhận:
 * - success: đã có đơn, mở vé bằng bookingCode;
 * - expired: hết giờ giữ ghế nên PayPal không trừ tiền, khách chọn lại ghế;
 * - reconcile: VNPAY đã thu tiền nhưng ghế đã bị nhả (CAN_DOI_SOAT), chưa có đơn, khách cần gọi CSKH;
 * - failed: giao dịch thất bại hoặc bị hủy, ghế còn giữ thì khách được thanh toán lại.
 */
export function paymentOutcome(result, error) {
  if (error) return error.response?.status === 409 ? 'expired' : 'failed';
  if (result?.status === 'THANH_CONG' && result.bookingCode) return 'success';
  if (result?.status === 'CAN_DOI_SOAT') return 'reconcile';
  return 'failed';
}
