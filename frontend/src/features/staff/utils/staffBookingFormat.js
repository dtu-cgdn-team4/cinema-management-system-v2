import { formatDate, formatTime, formatVnd } from '../../../utils/format.js';

export const STATUS_FILTER_OPTIONS = [
  { key: 'ALL', label: 'Tất cả trạng thái' },
  { key: 'PENDING', label: 'Chờ nhận vé' },
  { key: 'COLLECTED', label: 'Đã nhận vé' },
  { key: 'EXPIRED', label: 'Quá hạn' },
];

export const PAGE_SIZE_OPTIONS = [6, 10, 20];

const STATUS_META = {
  PENDING: {
    label: 'Chờ nhận vé',
    badgeClass: 'bg-[#fef3c7] border-[#fde68a] text-[#b45309]',
    canCollect: true,
    canExportPdf: false,
  },
  COLLECTED: {
    label: 'Đã nhận vé',
    badgeClass: 'bg-[#dcfce7] border-[#86efac] text-[#15803d]',
    canCollect: false,
    canExportPdf: true,
  },
  EXPIRED: {
    label: 'Quá hạn',
    badgeClass: 'bg-[#f1f5f9] border-[#cbd5e1] text-[#64748b]',
    canCollect: false,
    canExportPdf: false,
  },
};

const pad2 = (value) => String(value).padStart(2, '0');

/** Định dạng "19:30 - 25/11/2026 | Phòng 03" từ chuỗi ISO LocalDateTime và tên phòng. */
export function formatShowtimeLine(startsAt, roomName) {
  if (!startsAt) return roomName || '--';
  const timePart = formatTime(startsAt);
  const datePart = formatDate(startsAt);
  const base = `${timePart} - ${datePart}`;
  return roomName ? `${base} | ${roomName}` : base;
}

/** Định dạng "19:30 - 25/11/2026" trên mẫu vé nhiệt 80mm. */
export function formatTicketShowtime(startsAt) {
  if (!startsAt) return '--';
  return `${formatTime(startsAt)} - ${formatDate(startsAt)}`;
}

/** Định dạng ngắn thời gian đã nhận vé: "18:05 • 25/11". */
export function formatCollectedShort(collectedAt) {
  if (!collectedAt) return '';
  const date = new Date(collectedAt);
  if (Number.isNaN(date.getTime())) return '';
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())} • ${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
}

export function formatBookingCurrency(amount) {
  if (typeof amount !== 'number' && typeof amount !== 'string') return '0 đ';
  const numeric = Number(amount);
  return Number.isFinite(numeric) ? formatVnd(numeric) : '0 đ';
}

export function getPickupStatusMeta(status) {
  return STATUS_META[status] ?? STATUS_META.EXPIRED;
}

export function getChannelBadgeMeta(channel) {
  const normalized = String(channel || 'ONLINE').trim().toUpperCase();
  if (normalized === 'TAI_QUAY' || normalized === 'COUNTER') {
    return {
      label: normalized,
      className: 'bg-[#f1f5f9] border-[#cbd5e1] text-[#475569]',
    };
  }
  return {
    label: normalized,
    className: 'bg-[#eff6ff] border-[#bfdbfe] text-[#1d4ed8]',
  };
}

/** Tạo danh sách số trang hiển thị gọn (ví dụ [1, '...', 4, 5, 6, '...', 10]). */
export function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: Math.max(1, totalPages) }, (_, i) => i + 1);
  }
  const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const result = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push('...');
    }
    result.push(sorted[i]);
  }
  return result;
}

/** Chuẩn hóa nội dung đọc từ QR (chuỗi mã thuần, JSON chứa bookingCode, hoặc URL kết thúc bằng mã đơn). */
export function parseQrBookingCode(rawText) {
  const trimmed = String(rawText ?? '').trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      const fromJson = parsed?.bookingCode || parsed?.maDatVe || parsed?.code;
      if (typeof fromJson === 'string' && fromJson.trim()) {
        return fromJson.trim();
      }
    } catch {
      return trimmed;
    }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const paramCode = url.searchParams.get('bookingCode') || url.searchParams.get('code');
      if (paramCode?.trim()) return paramCode.trim();
      const segments = url.pathname.split('/').filter(Boolean);
      const last = segments.at(-1);
      if (last && last.toLowerCase() !== 'pdf' && last.toLowerCase() !== 'collect') {
        return decodeURIComponent(last).trim();
      }
    } catch {
      return trimmed;
    }
  }

  return trimmed;
}

function getUserRoleCode(user) {
  return String(user?.roleCode || user?.role || '').trim().toUpperCase();
}

/** Chỉ trả về true khi tài khoản có vai trò ADMIN. */
export function isAdminRole(user) {
  return getUserRoleCode(user) === 'ADMIN';
}

/** Chỉ cho phép nhân viên quầy vé (STAFF / NHAN_VIEN) thực hiện quét QR, nhận vé và xuất PDF. */
export function canPerformCounterActions(user) {
  const role = getUserRoleCode(user);
  return role === 'STAFF' || role === 'NHAN_VIEN';
}

/** Chuẩn hóa tham số query cho GET /api/v1/staff/bookings; chỉ gửi cinemaId khi isAdmin là true. */
export function buildStaffBookingsQueryParams({
  keyword = '',
  status = 'ALL',
  cinemaId,
  paidDate,
  showtimeDate,
  isAdmin = false,
  page = 0,
  size = 6,
} = {}) {
  const params = {
    status: status || 'ALL',
    page: Math.max(0, Number(page) || 0),
    size: Number(size) > 0 ? Number(size) : 6,
  };
  const trimmedKeyword = String(keyword ?? '').trim();
  if (trimmedKeyword) {
    params.keyword = trimmedKeyword;
  }
  if (isAdmin && cinemaId !== undefined && cinemaId !== null && cinemaId !== '') {
    const parsedCinemaId = Number(cinemaId);
    if (Number.isInteger(parsedCinemaId) && parsedCinemaId > 0) {
      params.cinemaId = parsedCinemaId;
    }
  }
  if (paidDate) params.paidDate = paidDate;
  if (showtimeDate) params.showtimeDate = showtimeDate;
  return params;
}

export const REPRINT_REASON_OPTIONS = [
  { code: 'KET_GIAY', label: 'Kẹt giấy / lỗi máy in' },
  { code: 'MO_QR', label: 'Mờ chữ / mờ mã QR' },
  { code: 'KHACH_MAT_RACH_VE', label: 'Khách làm mất / rách vé' },
  { code: 'KHAC', label: 'Lý do khác' },
];

const REPRINT_REASON_LABELS = Object.fromEntries(
  REPRINT_REASON_OPTIONS.map((opt) => [opt.code, opt.label]),
);

const ALERT_TYPE_LABELS = {
  NHAN_VIEN_VUOT_NGUONG: 'Nhân viên vượt ngưỡng ngày',
  DON_VE_VUOT_NGUONG: 'Đơn in lại nhiều lần',
  CA_HAI: 'Vượt ngưỡng nhân viên & đơn',
};

export function getReprintReasonLabel(code) {
  return REPRINT_REASON_LABELS[code] || code || '--';
}

export function getAlertTypeLabel(alertType) {
  return ALERT_TYPE_LABELS[alertType] || 'Bất thường';
}

/** Kiểm tra lý do in lại trước khi gửi API; trả về chuỗi lỗi hoặc '' nếu hợp lệ. */
export function validateReprintReason(reasonCode, reasonDetail = '') {
  if (!reasonCode || !REPRINT_REASON_LABELS[reasonCode]) {
    return 'Vui lòng chọn lý do in lại vé.';
  }
  const detail = String(reasonDetail ?? '').trim();
  if (reasonCode === 'KHAC' && detail.length < 5) {
    return 'Vui lòng nhập lý do chi tiết ít nhất 5 ký tự.';
  }
  if (detail.length > 500) {
    return 'Ghi chú lý do không được vượt quá 500 ký tự.';
  }
  return '';
}

/** Định dạng đầy đủ "HH:mm dd/MM/yyyy" cho thời điểm soát vé hoặc in lại. */
export function formatDateTimeFull(isoString) {
  if (!isoString) return '--';
  const timePart = formatTime(isoString);
  const datePart = formatDate(isoString);
  return timePart && datePart ? `${timePart} ${datePart}` : '--';
}
