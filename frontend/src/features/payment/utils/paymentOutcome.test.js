import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paymentOutcome } from './paymentOutcome.js';

test('thành công có mã đơn thì mở vé', () => {
  assert.equal(paymentOutcome({ status: 'THANH_CONG', bookingCode: 'CGABC23456' }), 'success');
});

test('VNPAY thu tiền khi ghế đã nhả thì cần đối soát', () => {
  assert.equal(paymentOutcome({ status: 'CAN_DOI_SOAT', bookingCode: null }), 'reconcile');
});

test('thất bại hoặc chưa có mã đơn thì cho thanh toán lại', () => {
  assert.equal(paymentOutcome({ status: 'THAT_BAI', bookingCode: null }), 'failed');
  assert.equal(paymentOutcome({ status: 'THANH_CONG', bookingCode: null }), 'failed');
});

test('409 là hết giờ giữ ghế, lỗi khác là thất bại', () => {
  assert.equal(paymentOutcome(null, { response: { status: 409 } }), 'expired');
  assert.equal(paymentOutcome(null, { response: { status: 400 } }), 'failed');
  assert.equal(paymentOutcome(null, new Error('network')), 'failed');
});
