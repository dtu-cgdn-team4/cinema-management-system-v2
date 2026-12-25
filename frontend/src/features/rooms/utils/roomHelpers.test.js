import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPreviewMatrix,
  computeTotalSeats,
  groupCinemasByCity,
  groupSeatsByRow,
  listPendingSeatChanges,
  summarizeSeatCounts,
  togglePendingRow,
  togglePendingSeat,
  validateCreateRoomForm,
} from './roomHelpers.js';

test('computeTotalSeats tính đúng ở giá trị biên và trả null khi ngoài khoảng 1-26 / 1-50', () => {
  assert.equal(computeTotalSeats(1, 1), 1);
  assert.equal(computeTotalSeats('8', '12'), 96);
  assert.equal(computeTotalSeats(26, 50), 1300);
  assert.equal(computeTotalSeats(0, 10), null);
  assert.equal(computeTotalSeats(27, 10), null);
  assert.equal(computeTotalSeats(5, 51), null);
  assert.equal(computeTotalSeats('5.5', '10'), null);
  assert.equal(computeTotalSeats('', '10'), null);
});

test('validateCreateRoomForm tự trim tên phòng và bắt lỗi đúng từng trường', () => {
  const ok = validateCreateRoomForm({
    rapId: '2',
    tenPhong: '  Phòng 9  ',
    soHang: '8',
    soGheMoiHang: '12',
  });
  assert.deepEqual(ok.errors, {});
  assert.deepEqual(ok.payload, { rapId: 2, tenPhong: 'Phòng 9', soHang: 8, soGheMoiHang: 12 });

  const boundaryName = validateCreateRoomForm({
    rapId: 1,
    tenPhong: 'x'.repeat(50),
    soHang: 26,
    soGheMoiHang: 50,
  });
  assert.deepEqual(boundaryName.errors, {});

  const invalid = validateCreateRoomForm({
    rapId: '',
    tenPhong: '   ',
    soHang: 27,
    soGheMoiHang: 0,
  });
  assert.equal(invalid.payload, null);
  assert.ok(invalid.errors.rapId);
  assert.ok(invalid.errors.tenPhong);
  assert.ok(invalid.errors.soHang);
  assert.ok(invalid.errors.soGheMoiHang);

  const tooLong = validateCreateRoomForm({
    rapId: 1,
    tenPhong: 'a'.repeat(51),
    soHang: 5,
    soGheMoiHang: 10,
  });
  assert.equal(tooLong.payload, null);
  assert.ok(tooLong.errors.tenPhong);
});

test('groupSeatsByRow gom nhóm theo hàng và sắp xếp theo cột', () => {
  const grouped = groupSeatsByRow([
    { id: 4, tenHang: 'B', soGhe: 2, viTriCot: 2, loaiGhe: 'VIP' },
    { id: 2, tenHang: 'A', soGhe: 2, viTriCot: 2, loaiGhe: 'THUONG' },
    { id: 1, tenHang: 'A', soGhe: 1, viTriCot: 1, loaiGhe: 'THUONG' },
    { id: 3, tenHang: 'B', soGhe: 1, viTriCot: 1, loaiGhe: 'THUONG' },
  ]);
  assert.deepEqual(
    grouped.map((g) => ({ rowName: g.rowName, ids: g.seats.map((s) => s.id) })),
    [
      { rowName: 'A', ids: [1, 2] },
      { rowName: 'B', ids: [3, 4] },
    ],
  );
});

test('togglePendingSeat đảo THUONG/VIP và xóa khỏi map khi quay lại loại gốc', () => {
  const seat = { id: 10, loaiGhe: 'THUONG' };
  const first = togglePendingSeat({}, seat);
  assert.deepEqual(first, { 10: 'VIP' });

  const reverted = togglePendingSeat(first, seat);
  assert.deepEqual(reverted, {});
});

test('togglePendingRow đảo toàn bộ hàng giữa THUONG và VIP', () => {
  const rowSeats = [
    { id: 1, loaiGhe: 'THUONG' },
    { id: 2, loaiGhe: 'VIP' },
    { id: 3, loaiGhe: 'THUONG' },
  ];
  assert.deepEqual(togglePendingRow({}, []), {});

  const makeAllVip = togglePendingRow({}, rowSeats);
  assert.deepEqual(makeAllVip, { 1: 'VIP', 3: 'VIP' });

  const makeAllStandard = togglePendingRow(makeAllVip, rowSeats);
  assert.deepEqual(makeAllStandard, { 2: 'THUONG' });

  const backToVip = togglePendingRow(makeAllStandard, rowSeats);
  assert.deepEqual(backToVip, { 1: 'VIP', 3: 'VIP' });

  const allStandardRow = [
    { id: 10, loaiGhe: 'THUONG' },
    { id: 11, loaiGhe: 'THUONG' },
  ];
  const toggledOnce = togglePendingRow({}, allStandardRow);
  assert.deepEqual(toggledOnce, { 10: 'VIP', 11: 'VIP' });
  assert.deepEqual(togglePendingRow(toggledOnce, allStandardRow), {});
});

test('summarizeSeatCounts tính đúng tổng, Thường, VIP và số ghế đang chờ đổi', () => {
  const seats = [
    { id: 1, loaiGhe: 'THUONG' },
    { id: 2, loaiGhe: 'VIP' },
    { id: 3, loaiGhe: 'THUONG' },
  ];
  assert.deepEqual(summarizeSeatCounts(seats, {}), {
    total: 3,
    standard: 2,
    vip: 1,
    pending: 0,
  });
  assert.deepEqual(summarizeSeatCounts(seats, { 1: 'VIP', 2: 'THUONG' }), {
    total: 3,
    standard: 2,
    vip: 1,
    pending: 2,
  });
});

test('buildPreviewMatrix dựng lưới xem trước hợp lệ và thu gọn khi vượt 12×20', () => {
  const small = buildPreviewMatrix('4', '6');
  assert.deepEqual(small, {
    rows: 4,
    cols: 6,
    shownRows: 4,
    shownCols: 6,
    truncatedRows: false,
    truncatedCols: false,
    rowLabels: ['A', 'B', 'C', 'D'],
    lastRowLabel: 'D',
  });

  const maxGrid = buildPreviewMatrix(26, 50);
  assert.equal(maxGrid.rows, 26);
  assert.equal(maxGrid.cols, 50);
  assert.equal(maxGrid.shownRows, 12);
  assert.equal(maxGrid.shownCols, 20);
  assert.equal(maxGrid.truncatedRows, true);
  assert.equal(maxGrid.truncatedCols, true);
  assert.equal(maxGrid.lastRowLabel, 'Z');
  assert.equal(maxGrid.rowLabels.length, 12);

  assert.equal(buildPreviewMatrix(0, 10), null);
  assert.equal(buildPreviewMatrix(27, 10), null);
  assert.equal(buildPreviewMatrix(5, 51), null);
  assert.equal(buildPreviewMatrix('', '10'), null);
});

test('groupCinemasByCity gom rạp theo thành phố và fallback về Khác', () => {
  const grouped = groupCinemasByCity([
    { id: 1, name: 'Landmark 81', city: 'TP. Hồ Chí Minh' },
    { id: 3, name: 'Đà Nẵng Center', city: 'Đà Nẵng' },
    { id: 2, name: 'Nguyễn Du', city: 'TP. Hồ Chí Minh' },
    { id: 9, name: 'Rạp mới', city: '' },
  ]);
  assert.deepEqual(
    grouped.map((g) => ({ city: g.city, ids: g.cinemas.map((c) => c.id) })),
    [
      { city: 'Đà Nẵng', ids: [3] },
      { city: 'Khác', ids: [9] },
      { city: 'TP. Hồ Chí Minh', ids: [1, 2] },
    ],
  );
});

test('listPendingSeatChanges trả đúng danh sách ghế chờ đổi kèm loại cũ và mới', () => {
  const seats = [
    { id: 1, tenHang: 'A', soGhe: 1, loaiGhe: 'THUONG' },
    { id: 2, tenHang: 'A', soGhe: 2, loaiGhe: 'VIP' },
    { id: 3, tenHang: 'B', soGhe: 1, loaiGhe: 'THUONG' },
  ];
  const changes = listPendingSeatChanges(seats, { 1: 'VIP', 2: 'THUONG' });
  assert.deepEqual(
    changes.map(({ id, label, fromType, toType }) => ({ id, label, fromType, toType })),
    [
      { id: 1, label: 'A1', fromType: 'THUONG', toType: 'VIP' },
      { id: 2, label: 'A2', fromType: 'VIP', toType: 'THUONG' },
    ],
  );
});
