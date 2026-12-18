import { formatDate, formatVnd } from '../../../utils/format.js';

// daysOfWeek theo ISO: 1 là Thứ 2, 7 là Chủ nhật
const DAY_NAMES = [null, 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];

/** [5, 6, 7] -> "Thứ 6, Thứ 7, CN"; [] -> "" (áp dụng mọi ngày). */
export const daysLabel = (days = []) => days.map((day) => DAY_NAMES[day]).join(', ');

/** "01/01/2026 – 31/12/2026" */
export const periodLabel = ({ startTime, endTime }) => `${formatDate(startTime)} – ${formatDate(endTime)}`;

/** Khuyến mãi số tiền trừ một lần trên cả đơn, phần trăm tính trên tổng tiền vé (Q&A #57). */
export const discountLabel = ({ discountType, discountValue }) =>
  discountType === 'PHAN_TRAM'
    ? `Giảm ${discountValue}% tổng tiền vé`
    : `Giảm ${formatVnd(discountValue)} mỗi đơn`;

/** Suất chiếu được áp dụng và cách nhận khuyến mãi khi thanh toán. */
export const applyLabel = ({ daysOfWeek = [], autoApplied, code }) => {
  const shows = daysOfWeek.length ? `Suất chiếu vào ${daysLabel(daysOfWeek)}` : 'Mọi suất chiếu';
  return `${shows}, ${autoApplied ? 'tự động trừ khi thanh toán' : `nhập mã ${code} khi thanh toán`}`;
};
