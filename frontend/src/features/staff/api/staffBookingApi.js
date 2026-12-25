import apiClient, { errorMessage } from '@/services/apiClient';
import { buildStaffBookingsQueryParams } from '../utils/staffBookingFormat';

/** Lấy danh sách đặt vé theo phạm vi rạp của nhân viên (hoặc theo cinemaId với ADMIN). */
export function fetchStaffBookings(options = {}) {
  const params = buildStaffBookingsQueryParams(options);
  return apiClient.get('/staff/bookings', { params });
}

/** Lấy chi tiết đơn đặt vé để đối chiếu QR và hiển thị xem trước vé nhiệt 80mm. */
export function fetchStaffBookingDetail(bookingCode, source) {
  const encoded = encodeURIComponent(String(bookingCode ?? '').trim());
  const params = source ? { source } : undefined;
  return apiClient.get(`/staff/bookings/${encoded}`, { params });
}

/** Xác nhận khách đã nhận vé tại quầy với header Idempotency-Key chống gửi trùng. */
export function collectStaffBooking(bookingCode, idempotencyKey) {
  const encoded = encodeURIComponent(String(bookingCode ?? '').trim());
  const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined;
  return apiClient.post(`/staff/bookings/${encoded}/collect`, null, { headers });
}

/** Tải luồng byte PDF vé khổ nhiệt 80mm lần đầu (chỉ thành công khi printCount = 0). */
export function fetchStaffBookingPdfBlob(bookingCode) {
  const encoded = encodeURIComponent(String(bookingCode ?? '').trim());
  return apiClient.get(`/staff/bookings/${encoded}/pdf`, {
    responseType: 'blob',
    headers: { Accept: 'application/pdf' },
  });
}

/** In lại vé PDF có lý do bắt buộc (từ lần in thứ 2 trở đi), trả về PDF có banner BẢN IN LẠI. */
export function reprintStaffBookingPdfBlob(bookingCode, { reasonCode, reasonDetail } = {}) {
  const encoded = encodeURIComponent(String(bookingCode ?? '').trim());
  return apiClient.post(
    `/staff/bookings/${encoded}/reprint-pdf`,
    {
      reasonCode,
      reasonDetail: reasonDetail?.trim() ? reasonDetail.trim() : null,
    },
    {
      responseType: 'blob',
      headers: { Accept: 'application/pdf' },
    },
  );
}

/** Tra cứu thông tin vé & trạng thái soát từng ghế bằng mã QR đơn hoặc QR từng ghế. */
export function lookupCheckinByQr(code) {
  return apiClient.get('/staff/bookings/checkin/lookup', {
    params: { code: String(code ?? '').trim() },
  });
}

/** Xác nhận soát vé vào rạp (1 lần dùng) cho các ghế đã chọn. */
export function confirmSeatCheckin({ bookingCode, seatCodes }) {
  return apiClient.post('/staff/bookings/checkin', {
    bookingCode: String(bookingCode ?? '').trim(),
    seatCodes,
  });
}

/** Lấy lịch sử in lại vé & thống kê cảnh báo bất thường cho ADMIN. */
export function fetchAdminReprintLogs({
  cinemaId,
  staffId,
  onlyAlerts,
  verified,
  keyword,
  page = 0,
  size = 10,
} = {}) {
  const params = {
    page: Math.max(0, Number(page) || 0),
    size: Number(size) > 0 ? Number(size) : 10,
  };
  if (cinemaId !== undefined && cinemaId !== null && cinemaId !== '') {
    params.cinemaId = Number(cinemaId);
  }
  if (staffId !== undefined && staffId !== null && staffId !== '') {
    params.staffId = Number(staffId);
  }
  if (onlyAlerts) params.onlyAlerts = true;
  if (verified === true || verified === false) params.verified = verified;
  if (String(keyword ?? '').trim()) params.keyword = String(keyword).trim();
  return apiClient.get('/admin/bookings/reprints', { params });
}

/** Admin đánh dấu đã xác minh một lượt in lại vé (kèm ghi chú tùy chọn). */
export function verifyAdminReprintLog(reprintId, note = '') {
  return apiClient.patch(`/admin/bookings/reprints/${reprintId}/verify`, {
    note: String(note ?? '').trim() || null,
  });
}

/** Phân tích payload lỗi (JSON hoặc Blob PDF lỗi) trả về { errorCode, message }. */
export async function extractStaffErrorInfo(err) {
  const responseData = err?.response?.data;
  if (typeof Blob !== 'undefined' && responseData instanceof Blob) {
    try {
      const text = await responseData.text();
      const parsed = JSON.parse(text);
      return {
        errorCode: parsed?.errorCode || '',
        message: parsed?.message || errorMessage(err),
      };
    } catch {
      return { errorCode: '', message: errorMessage(err) };
    }
  }
  return {
    errorCode: responseData?.errorCode || '',
    message: responseData?.message || errorMessage(err),
  };
}

/** Đọc thông báo lỗi tiếng Việt từ phản hồi JSON thông thường hoặc Blob lỗi khi tải PDF. */
export async function extractStaffErrorMessage(err) {
  const { message } = await extractStaffErrorInfo(err);
  return message;
}
