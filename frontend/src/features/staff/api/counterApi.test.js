import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counterApi } from './counterApi.js';

test('counter requests use the staff endpoints and payment idempotency headers', async () => {
  const calls = [];
  const client = {
    get: (...args) => calls.push(['GET', ...args]),
    post: (...args) => calls.push(['POST', ...args]),
  };
  const api = counterApi(client);
  await api.holdCounterSeats(7, [{ id: 11 }, { id: 12 }]);
  await api.checkoutCounter(7, 'SAVE');
  await api.payCounterCash(7, { amountReceived: 100000 }, 'cash-key');
  await api.createCounterTransfer(7, null, 'transfer-key');
  await api.getCounterTransfer('REF/1');
  await api.confirmCounterTransfer('REF/1', { amountReceived: 90000 });
  assert.deepEqual(calls, [
    ['POST', '/counter/showtimes/7/holds', { quantity: 2, seatIds: [11, 12] }],
    ['POST', '/counter/showtimes/7/checkout', null, { params: { promotionCode: 'SAVE' } }],
    ['POST', '/counter/showtimes/7/cash-payment', { amountReceived: 100000 }, { headers: { 'Idempotency-Key': 'cash-key' } }],
    ['POST', '/counter/showtimes/7/transfer-payment', { promotionCode: null }, { headers: { 'Idempotency-Key': 'transfer-key' } }],
    ['GET', '/counter/transfer-payments/REF%2F1'],
    ['POST', '/counter/transfer-payments/REF%2F1/confirm', { amountReceived: 90000 }],
  ]);
});

test('API failures propagate to the POS', async () => {
  const conflict = Object.assign(new Error('Seat taken'), { response: { status: 409 } });
  const api = counterApi({ post: async () => { throw conflict; } });
  await assert.rejects(api.holdCounterSeats(7, [{ id: 11 }]), (error) => error === conflict);
});
