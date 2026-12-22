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
