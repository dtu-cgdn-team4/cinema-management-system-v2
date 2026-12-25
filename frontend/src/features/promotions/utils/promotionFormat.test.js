import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyLabel, daysLabel, discountLabel, periodLabel } from './promotionFormat.js';

test('thứ áp dụng theo ISO, không có thứ nghĩa là mọi ngày', () => {
  assert.equal(daysLabel([2]), 'Thứ 3');
  assert.equal(daysLabel([5, 6, 7]), 'Thứ 6, Thứ 7, CN');
  assert.equal(daysLabel([]), '');
});

test('số tiền giảm một lần mỗi đơn, phần trăm tính trên tổng tiền vé', () => {
  assert.equal(discountLabel({ discountType: 'SO_TIEN', discountValue: 10000 }), 'Giảm 10.000 đ mỗi đơn');
  assert.equal(discountLabel({ discountType: 'PHAN_TRAM', discountValue: 20 }), 'Giảm 20% tổng tiền vé');
});

test('thời gian hiển thị theo ngày dd/MM/yyyy', () => {
  assert.equal(periodLabel({ startTime: '2026-01-01T00:00:00', endTime: '2026-12-31T23:59:59' }),
    '01/01/2026 – 31/12/2026');
});

test('cách áp dụng: tự động hoặc nhập mã, kèm thứ nếu có', () => {
  assert.equal(applyLabel({ daysOfWeek: [2], autoApplied: true, code: null }),
    'Suất chiếu vào Thứ 3, tự động trừ khi thanh toán');
  assert.equal(applyLabel({ daysOfWeek: [], autoApplied: false, code: 'HSSV20' }),
    'Mọi suất chiếu, nhập mã HSSV20 khi thanh toán');
});
