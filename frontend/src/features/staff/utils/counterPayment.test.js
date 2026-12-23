import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canReceiveCash, transferOutcome, paymentKey } from './counterPayment.js';

test('cash requires an entered whole amount covering the checkout balance', () => {
  assert.equal(canReceiveCash('', 0), false);
  assert.equal(canReceiveCash('89999', 90000), false);
  assert.equal(canReceiveCash('90000', 90000), true);
  assert.equal(canReceiveCash('100000', 90000), true);
  assert.equal(canReceiveCash('90000.5', 90000), false);
});
test('only server success completes a transfer', () => {
  assert.equal(transferOutcome('CHO_THANH_TOAN'), 'pending');
  assert.equal(transferOutcome('THANH_CONG'), 'complete');
  assert.equal(transferOutcome('THAT_BAI'), 'failed');
  assert.equal(transferOutcome('CAN_DOI_SOAT'), 'reconcile');
  assert.equal(transferOutcome('UNKNOWN'), 'unknown');
});
test('retry reuses the original payment key', () => {
  const keys = {};
  let sequence = 0;
  const generate = () => String(++sequence);
  assert.equal(paymentKey(keys, 'cash', generate), paymentKey(keys, 'cash', generate));
  assert.notEqual(paymentKey(keys, 'cash', generate), paymentKey(keys, 'transfer', generate));
});
import { holdAndCheckout, submitWithKey } from './counterPayment.js';

test('checkout follows a successful hold and propagates conflicts without checkout', async () => {
  const calls = [];
  const api = {
    hold: async (id, seats) => { calls.push(['hold', id, seats]); },
    checkout: async (id) => { calls.push(['checkout', id]); return { payableAmount: 85000, seats: [{ seatId: 3 }] }; },
  };
  const seats = [{ id: 3 }];
  assert.equal((await holdAndCheckout(api, 8, seats)).payableAmount, 85000);
  assert.deepEqual(calls, [['hold', 8, seats], ['checkout', 8]]);
  api.hold = async () => { throw new Error('Seat taken'); };
  calls.length = 0;
  await assert.rejects(holdAndCheckout(api, 8, seats), /Seat taken/);
  assert.deepEqual(calls, []);
});

test('network failure retries the same payment intent with the same key', async () => {
  const keys = {};
  const sent = [];
  const send = async (key) => {
    sent.push(key);
    if (sent.length === 1) throw new Error('Network');
    return { bookingCode: 'B1' };
  };
  await assert.rejects(submitWithKey(keys, 'cash', () => 'first', send), /Network/);
  assert.equal((await submitWithKey(keys, 'cash', () => 'second', send)).bookingCode, 'B1');
  assert.deepEqual(sent, ['first', 'first']);
});

test('rejects checkout if another session changed the held seats', async () => {
  const api = { hold: async () => {}, checkout: async () => ({ seats: [{ seatId: 99 }] }) };
  await assert.rejects(holdAndCheckout(api, 8, [{ id: 3 }]), /Danh sách ghế/);
});

import { buildCashChips, formatCountdown, getCashState } from './counterPayment.js';

test('getCashState distinguishes empty, shortfall, and enough cash', () => {
  assert.deepEqual(getCashState('', 180000), { status: 'empty', received: 0, shortfall: 0, change: 0 });
  assert.deepEqual(getCashState('150000', 180000), { status: 'short', received: 150000, shortfall: 30000, change: 0 });
  assert.deepEqual(getCashState('200000', 180000), { status: 'enough', received: 200000, shortfall: 0, change: 20000 });
});

test('buildCashChips returns exact due plus 3 higher denominations', () => {
  assert.deepEqual(buildCashChips(180000), [180000, 200000, 300000, 500000]);
  assert.deepEqual(buildCashChips(1200000), [1200000, 1300000, 1400000, 2000000]);
});

test('formatCountdown formats MM:SS and clamps at 00:00', () => {
  const base = new Date('2026-12-23T10:00:00Z').getTime();
  assert.equal(formatCountdown('2026-12-23T10:05:09Z', base), '05:09');
  assert.equal(formatCountdown('2026-12-23T09:59:50Z', base), '00:00');
});
