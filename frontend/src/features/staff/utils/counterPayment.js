export const canReceiveCash = (value, due) => Number.isSafeInteger(Number(value)) && Number(value) >= due && Number(value) >= 0 && String(value).trim() !== '';
export const transferOutcome = (status) => {
  if (status === 'THANH_CONG') return 'complete';
  if (status === 'CHO_THANH_TOAN') return 'pending';
  if (status === 'CAN_DOI_SOAT') return 'reconcile';
  if (status === 'THAT_BAI') return 'failed';
  return 'unknown';
};
export const paymentKey = (keys, method, generate) => {
  keys[method] ||= generate();
  return keys[method];
};

export const holdAndCheckout = async (api, showtimeId, seats) => {
  await api.hold(showtimeId, seats);
  const summary = await api.checkout(showtimeId);
  const expected = new Set(seats.map((seat) => seat.id));
  if (summary.seats?.length !== expected.size || summary.seats.some((seat) => !expected.has(seat.seatId))) {
    throw new Error("Danh sách ghế giữ đã thay đổi. Vui lòng chọn lại ghế.");
  }
  return summary;
};

export const submitWithKey = (keys, method, generate, send) =>
  send(paymentKey(keys, method, generate));

const ROUND_DENOMINATIONS = [50000, 100000, 200000, 300000, 500000, 1000000, 2000000];

/** Trả về tối đa 4 mệnh giá nhanh: "Đủ" + các mệnh giá tròn lớn hơn tổng tiền. */
export const buildCashChips = (total) => {
  const due = Math.max(0, Number(total) || 0);
  const higher = ROUND_DENOMINATIONS.filter((amount) => amount > due);
  if (higher.length < 3 && due > 0) {
    const step = 100000;
    let next = Math.ceil((due + 1) / step) * step;
    while (higher.length < 3) {
      if (!higher.includes(next)) higher.push(next);
      next += step;
    }
    higher.sort((a, b) => a - b);
  }
  return [due, ...higher.slice(0, 3)];
};

/** Phân tách 3 trạng thái tiền mặt: chưa nhập, thiếu tiền, đủ tiền. */
export const getCashState = (value, total) => {
  const due = Math.max(0, Number(total) || 0);
  const raw = String(value ?? '').trim();
  if (raw === '') return { status: 'empty', received: 0, shortfall: 0, change: 0 };
  const received = Number(raw);
  if (canReceiveCash(raw, due)) {
    return { status: 'enough', received, shortfall: 0, change: received - due };
  }
  const validWhole = Number.isSafeInteger(received) && received >= 0;
  return {
    status: 'short',
    received: validWhole ? received : null,
    shortfall: validWhole ? Math.max(0, due - received) : due,
    change: 0,
  };
};

/** Định dạng thời gian còn lại dạng MM:SS, chặn dưới ở 00:00. */
export const formatCountdown = (expiresAt, nowMs) => {
  if (!expiresAt) return '00:00';
  const target = new Date(expiresAt).getTime();
  if (Number.isNaN(target)) return '00:00';
  const seconds = Math.max(0, Math.floor((target - nowMs) / 1000));
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
};
