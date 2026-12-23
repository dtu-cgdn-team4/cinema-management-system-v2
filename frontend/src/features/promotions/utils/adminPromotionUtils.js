import { formatVnd } from '../../../utils/format.js';

export const PROMOTION_STATUS = {
  DANG_DIEN_RA: 'DANG_DIEN_RA',
  SAP_DIEN_RA: 'SAP_DIEN_RA',
  DA_KET_THUC: 'DA_KET_THUC',
  DA_NGUNG: 'DA_NGUNG',
};

export const PROMOTION_STATUS_META = {
  [PROMOTION_STATUS.DANG_DIEN_RA]: {
    label: 'Đang diễn ra',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  [PROMOTION_STATUS.SAP_DIEN_RA]: {
    label: 'Sắp diễn ra',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  [PROMOTION_STATUS.DA_KET_THUC]: {
    label: 'Đã kết thúc',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-600',
  },
  [PROMOTION_STATUS.DA_NGUNG]: {
    label: 'Đã ngừng',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
  },
};

export const PROMOTION_TABS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: PROMOTION_STATUS.DANG_DIEN_RA, label: 'Đang diễn ra' },
  { key: PROMOTION_STATUS.SAP_DIEN_RA, label: 'Sắp diễn ra' },
  { key: PROMOTION_STATUS.DA_KET_THUC, label: 'Đã kết thúc' },
  { key: PROMOTION_STATUS.DA_NGUNG, label: 'Đã ngừng' },
];

export const ISO_DAYS = [
  { value: 1, short: 'T2', label: 'Thứ 2' },
  { value: 2, short: 'T3', label: 'Thứ 3' },
  { value: 3, short: 'T4', label: 'Thứ 4' },
  { value: 4, short: 'T5', label: 'Thứ 5' },
  { value: 5, short: 'T6', label: 'Thứ 6' },
  { value: 6, short: 'T7', label: 'Thứ 7' },
  { value: 7, short: 'CN', label: 'Chủ nhật' },
];

export const MAX_PROMOTION_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PROMOTION_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const CODE_REGEX = /^[A-Z0-9_-]{3,50}$/;

export function formatDiscountValue(discountType, discountValue) {
  if (discountType === 'PHAN_TRAM') {
    return `${discountValue}%`;
  }
  return formatVnd(discountValue ?? 0);
}

export function formatDaysShort(daysOfWeek = []) {
  if (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0) {
    return 'Mọi ngày';
  }
  const map = new Map(ISO_DAYS.map((d) => [d.value, d.short]));
  return [...daysOfWeek]
    .sort((a, b) => a - b)
    .map((d) => map.get(d))
    .filter(Boolean)
    .join(', ');
}

/** Chuyển chuỗi ISO LocalDateTime từ BE ("2026-12-22T09:00:00") sang giá trị input datetime-local ("2026-12-22T09:00"). */
export function toDateTimeInputValue(isoString) {
  if (!isoString || typeof isoString !== 'string') return '';
  const match = isoString.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/);
  return match ? match[1] : isoString;
}

/** Hiển thị thời gian ngắn gọn "dd/MM/yyyy HH:mm". */
export function formatDateTimeDisplay(isoString) {
  if (!isoString) return '—';
  const match = String(isoString).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return isoString;
  const [, year, month, day, hour, minute] = match;
  return `${day}/${month}/${year} ${hour}:${minute}`;
}

export function extractPromotionFieldErrors(err) {
  const details = err?.response?.data?.errors;
  if (details && typeof details === 'object') {
    return details;
  }
  if (
    err?.response?.data?.errorCode === 'VALIDATION_ERROR' &&
    err?.response?.data?.data &&
    typeof err.response.data.data === 'object'
  ) {
    return err.response.data.data;
  }
  return {};
}

export function validatePromotionForm(form, { imageFile, requireImage = true } = {}) {
  const errors = {};

  if (!form.title || !form.title.trim()) {
    errors.title = 'Vui lòng nhập tiêu đề chương trình khuyến mãi.';
  } else if (form.title.trim().length > 255) {
    errors.title = 'Tiêu đề không được vượt quá 255 ký tự.';
  }

  if (!form.autoApplied) {
    const code = (form.code || '').trim().toUpperCase();
    if (!code) {
      errors.code = 'Vui lòng nhập mã giảm giá (hoặc chuyển sang chế độ Tự động áp dụng).';
    } else if (!CODE_REGEX.test(code)) {
      errors.code = 'Mã chỉ gồm chữ in hoa không dấu, số, dấu - hoặc _ (3–50 ký tự).';
    }
  }

  if (!form.content || !form.content.trim()) {
    errors.content = 'Vui lòng nhập nội dung mô tả chương trình.';
  }

  const hasImageUrl = Boolean(form.imageUrl && form.imageUrl.trim());
  if (requireImage && !imageFile && !hasImageUrl) {
    errors.image = 'Vui lòng tải ảnh banner lên hoặc nhập đường dẫn hình ảnh.';
  }

  const valueNum = Number(form.discountValue);
  if (!form.discountValue || Number.isNaN(valueNum) || valueNum < 1) {
    errors.discountValue = 'Mức giảm giá phải từ 1 trở lên.';
  } else if (form.discountType === 'PHAN_TRAM' && valueNum > 100) {
    errors.discountValue = 'Mức giảm theo phần trăm không được vượt quá 100%.';
  }

  if (!form.startTime) {
    errors.startTime = 'Vui lòng chọn thời gian bắt đầu.';
  }
  if (!form.endTime) {
    errors.endTime = 'Vui lòng chọn thời gian kết thúc.';
  }
  if (form.startTime && form.endTime && form.endTime <= form.startTime) {
    errors.endTime = 'Thời gian kết thúc phải sau thời gian bắt đầu.';
  }

  return errors;
}
