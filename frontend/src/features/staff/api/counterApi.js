export function counterApi(client) {
  const counter = '/counter';
  const show = (id) => `${counter}/showtimes/${encodeURIComponent(id)}`;
  const transfer = (reference) => `${counter}/transfer-payments/${encodeURIComponent(reference)}`;
  const headers = (key) => ({ headers: { 'Idempotency-Key': key } });
  return {
    getStaffPosShowtimes: (id, { date } = {}) => client.get(`${counter}/movies/${id}/showtimes`, { params: { date } }),
    getStaffPosSeatMap: (id) => client.get(`${show(id)}/seats`),
    holdCounterSeats: (id, seats) => client.post(`${show(id)}/holds`, { quantity: seats.length, seatIds: seats.map((seat) => seat.id) }),
    checkoutCounter: (id, promotionCode) => client.post(`${show(id)}/checkout`, null, { params: { promotionCode: promotionCode || undefined } }),
    findCounterCustomer: (phone) => client.get(`${counter}/customers`, { params: { phone } }),
    payCounterCash: (id, body, key) => client.post(`${show(id)}/cash-payment`, body, headers(key)),
    createCounterTransfer: (id, promotionCode, key) => client.post(`${show(id)}/transfer-payment`, { promotionCode: promotionCode || null }, headers(key)),
    getCounterTransfer: (reference) => client.get(transfer(reference)),
    confirmCounterTransfer: (reference, body) => client.post(`${transfer(reference)}/confirm`, body),
  };
}
