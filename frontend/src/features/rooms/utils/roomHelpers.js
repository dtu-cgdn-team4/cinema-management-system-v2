export const MAX_KEYWORD_LENGTH = 28;
export const MAX_ROOM_NAME = 50;
export const MIN_ROWS = 1;
export const MAX_ROWS = 26;
export const MIN_COLS = 1;
export const MAX_COLS = 50;

export const NO_CREATE_PERMISSION_MSG = 'Bạn không có quyền thêm phòng chiếu.';
export const CREATE_SUCCESS_MSG = 'Thêm phòng chiếu thành công';
export const CREATE_FAILED_MSG = 'Không thể tạo phòng chiếu. Vui lòng thử lại.';

export const isAdminUser = (user) =>
  user?.role === 'ADMIN' || user?.roleCode === 'ADMIN';

/** Trả số nguyên dương từ chuỗi/số hợp lệ, ngược lại null (loại số thập phân, chữ). */
export function parsePositiveInt(value) {
  const text = String(value ?? '').trim();
  if (!/^\d+$/.test(text)) return null;
  const parsed = Number(text);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

/** Tự động tính tổng số ghế khi số hàng (1–26) và số ghế mỗi hàng (1–50) hợp lệ. */
export function computeTotalSeats(soHang, soGheMoiHang) {
  const rows = parsePositiveInt(soHang);
  const cols = parsePositiveInt(soGheMoiHang);
  if (rows === null || cols === null) return null;
  if (rows < MIN_ROWS || rows > MAX_ROWS || cols < MIN_COLS || cols > MAX_COLS) return null;
  return rows * cols;
}

/** Kiểm tra form Thêm phòng chiếu (SRS 6.12.3); trim tên phòng trước khi kiểm tra và gửi API. */
export function validateCreateRoomForm({ rapId, tenPhong, soHang, soGheMoiHang }) {
  const errors = {};
  const cinemaId = parsePositiveInt(rapId);
  if (cinemaId === null) errors.rapId = 'Vui lòng chọn rạp.';

  const trimmedName = String(tenPhong ?? '').trim();
  if (!trimmedName) {
    errors.tenPhong = 'Tên phòng chiếu không được để trống.';
  } else if (trimmedName.length > MAX_ROOM_NAME) {
    errors.tenPhong = `Tên phòng chiếu tối đa ${MAX_ROOM_NAME} ký tự.`;
  }

  const rows = parsePositiveInt(soHang);
  if (rows === null || rows < MIN_ROWS || rows > MAX_ROWS) {
    errors.soHang = `Số hàng ghế phải là số nguyên từ ${MIN_ROWS} đến ${MAX_ROWS}.`;
  }

  const cols = parsePositiveInt(soGheMoiHang);
  if (cols === null || cols < MIN_COLS || cols > MAX_COLS) {
    errors.soGheMoiHang = `Số ghế mỗi hàng phải là số nguyên từ ${MIN_COLS} đến ${MAX_COLS}.`;
  }

  return {
    errors,
    payload: Object.keys(errors).length
      ? null
      : { rapId: cinemaId, tenPhong: trimmedName, soHang: rows, soGheMoiHang: cols },
  };
}

/** Gom danh sách ghế theo tên hàng (A..Z) và cột tăng dần để dựng lưới sơ đồ. */
export function groupSeatsByRow(seats = []) {
  const map = new Map();
  for (const seat of seats) {
    const key = seat.tenHang ?? '';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(seat);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([rowName, rowSeats]) => ({
      rowName,
      seats: [...rowSeats].sort(
        (a, b) => (a.viTriCot ?? a.soGhe ?? 0) - (b.viTriCot ?? b.soGhe ?? 0),
      ),
    }));
}

/** Đảo THUONG <-> VIP cho ghế được click; click lại về loại gốc thì bỏ khỏi danh sách chờ lưu. */
export function togglePendingSeat(pendingMap, seat) {
  const currentType = pendingMap[seat.id] ?? seat.loaiGhe;
  const nextType = currentType === 'VIP' ? 'THUONG' : 'VIP';
  const next = { ...pendingMap };
  if (nextType === seat.loaiGhe) {
    delete next[seat.id];
  } else {
    next[seat.id] = nextType;
  }
  return next;
}

/** Đảo toàn bộ hàng: nếu cả hàng đang VIP thì chuyển Thường, ngược lại chuyển VIP. */
export function togglePendingRow(pendingMap, rowSeats = []) {
  if (!rowSeats.length) return pendingMap;
  const allVip = rowSeats.every((seat) => (pendingMap[seat.id] ?? seat.loaiGhe) === 'VIP');
  const targetType = allVip ? 'THUONG' : 'VIP';
  const next = { ...pendingMap };
  for (const seat of rowSeats) {
    if (targetType === seat.loaiGhe) {
      delete next[seat.id];
    } else {
      next[seat.id] = targetType;
    }
  }
  return next;
}

/** Đếm số lượng ghế Thường, VIP và số ghế đang chờ lưu. */
export function summarizeSeatCounts(seats = [], pendingMap = {}) {
  let standard = 0;
  let vip = 0;
  let pending = 0;
  for (const seat of seats) {
    const isPending = pendingMap[seat.id] !== undefined;
    const effectiveType = isPending ? pendingMap[seat.id] : seat.loaiGhe;
    if (isPending) pending += 1;
    if (effectiveType === 'VIP') {
      vip += 1;
    } else {
      standard += 1;
    }
  }
  return { total: seats.length, standard, vip, pending };
}

/** Dựng ma trận xem trước gọn cho màn hình Thêm phòng chiếu (tối đa 12×20). */
export function buildPreviewMatrix(soHang, soGheMoiHang, maxRows = 12, maxCols = 20) {
  const rows = parsePositiveInt(soHang);
  const cols = parsePositiveInt(soGheMoiHang);
  if (rows === null || cols === null) return null;
  if (rows < MIN_ROWS || rows > MAX_ROWS || cols < MIN_COLS || cols > MAX_COLS) return null;
  const shownRows = Math.min(rows, maxRows);
  const shownCols = Math.min(cols, maxCols);
  return {
    rows,
    cols,
    shownRows,
    shownCols,
    truncatedRows: rows > shownRows,
    truncatedCols: cols > shownCols,
    rowLabels: Array.from({ length: shownRows }, (_, i) => String.fromCharCode(65 + i)),
    lastRowLabel: String.fromCharCode(64 + rows),
  };
}

/** Gom danh sách rạp theo thành phố để dựng <optgroup> gọn trên dropdown. */
export function groupCinemasByCity(cinemas = []) {
  const map = new Map();
  for (const cinema of cinemas) {
    const city = String(cinema?.city ?? '').trim() || 'Khác';
    if (!map.has(city)) map.set(city, []);
    map.get(city).push(cinema);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'vi'))
    .map(([city, items]) => ({ city, cinemas: items }));
}

/** Liệt kê danh sách ghế đang chờ đổi loại theo thứ tự hàng/cột để hiện trên panel tóm tắt. */
export function listPendingSeatChanges(seats = [], pendingMap = {}) {
  return seats
    .filter((seat) => pendingMap[seat.id] !== undefined)
    .map((seat) => ({
      id: seat.id,
      label: `${seat.tenHang}${seat.soGhe}`,
      fromType: seat.loaiGhe,
      toType: pendingMap[seat.id],
      seat,
    }));
}
