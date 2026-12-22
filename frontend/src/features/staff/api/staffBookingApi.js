import apiClient, { errorMessage } from '@/services/apiClient';
import { buildStaffBookingsQueryParams } from '../utils/staffBookingFormat';
import { isStaffMockEnabled } from './staffMockMode';
import {
  mockCollectStaffBooking,
  mockFetchStaffBookingDetail,
  mockFetchStaffBookingPdf,
  mockFetchStaffBookings,
} from './staffMockData';

/** Lấy danh sách đặt vé theo phạm vi rạp của nhân viên (hoặc theo cinemaId với ADMIN). */
export function fetchStaffBookings(options = {}) {
  const params = buildStaffBookingsQueryParams(options);
  if (isStaffMockEnabled()) return mockFetchStaffBookings(params);
  return apiClient.get('/staff/bookings', { params });
}

/** Lấy chi tiết đơn đặt vé để đối chiếu QR và hiển thị xem trước vé nhiệt 80mm. */
export function fetchStaffBookingDetail(bookingCode, source) {
  const encoded = encodeURIComponent(String(bookingCode ?? '').trim());
  const params = source ? { source } : undefined;
  if (isStaffMockEnabled()) return mockFetchStaffBookingDetail(decodeURIComponent(encoded));
  return apiClient.get(`/staff/bookings/${encoded}`, { params });
}

/** Xác nhận khách đã nhận vé tại quầy với header Idempotency-Key chống gửi trùng. */
export function collectStaffBooking(bookingCode, idempotencyKey) {
  const encoded = encodeURIComponent(String(bookingCode ?? '').trim());
  const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined;
  if (isStaffMockEnabled()) return mockCollectStaffBooking(decodeURIComponent(encoded));
  return apiClient.post(`/staff/bookings/${encoded}/collect`, null, { headers });
}

/** Tải luồng byte PDF vé khổ nhiệt 80mm để mở tab xem trước/in hoặc lưu file. */
export function fetchStaffBookingPdfBlob(bookingCode) {
  const encoded = encodeURIComponent(String(bookingCode ?? '').trim());
  if (isStaffMockEnabled()) return mockFetchStaffBookingPdf(decodeURIComponent(encoded));
  return apiClient.get(`/staff/bookings/${encoded}/pdf`, {
    responseType: 'blob',
    headers: { Accept: 'application/pdf' },
  });
}

/** Đọc thông báo lỗi tiếng Việt từ phản hồi JSON thông thường hoặc Blob lỗi khi tải PDF. */
export async function extractStaffErrorMessage(err) {
  const responseData = err?.response?.data;
  if (typeof Blob !== 'undefined' && responseData instanceof Blob) {
    try {
      const text = await responseData.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      return errorMessage(err);
    }
  }
  return errorMessage(err);
}
