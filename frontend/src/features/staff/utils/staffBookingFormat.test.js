import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatCollectedShort,
  formatShowtimeLine,
  getChannelBadgeMeta,
  getPaginationItems,
  getPickupStatusMeta,
  parseQrBookingCode,
} from './staffBookingFormat.js';

describe('staffBookingFormat', () => {
  it('định dạng suất chiếu và thời gian nhận vé đúng chuẩn Figma', () => {
    assert.equal(formatShowtimeLine('2026-11-25T19:30:00', 'Phòng 03'), '19:30 - 25/11/2026 | Phòng 03');
    assert.equal(formatCollectedShort('2026-11-25T18:05:00'), '18:05 • 25/11');
  });

  it('khóa thao tác Nhận vé và PDF khi đơn Đã nhận vé hoặc Quá hạn đúng Q&A #61', () => {
    const pending = getPickupStatusMeta('PENDING');
    assert.equal(pending.canCollect, true);
    assert.equal(pending.canExportPdf, false);

    const collected = getPickupStatusMeta('COLLECTED');
    assert.equal(collected.canCollect, false);
    assert.equal(collected.canExportPdf, true);

    const expired = getPickupStatusMeta('EXPIRED');
    assert.equal(expired.canCollect, false);
    assert.equal(expired.canExportPdf, false);
  });

  it('phân biệt nhãn kênh ONLINE và TAI_QUAY', () => {
    assert.equal(getChannelBadgeMeta('ONLINE').label, 'ONLINE');
    assert.equal(getChannelBadgeMeta('TAI_QUAY').label, 'TAI_QUAY');
  });

  it('tách được mã đặt vé từ chuỗi QR thuần, JSON hoặc URL', () => {
    assert.equal(parseQrBookingCode('  VE-20261125-01  '), 'VE-20261125-01');
    assert.equal(parseQrBookingCode('{"bookingCode":"GLX-2810-0716"}'), 'GLX-2810-0716');
    assert.equal(parseQrBookingCode('https://cinema.local/staff/bookings/GLX-0411-2826'), 'GLX-0411-2826');
    assert.equal(parseQrBookingCode(''), '');
  });

  it('rút gọn danh sách trang với dấu ba chấm khi nhiều hơn 5 trang', () => {
    assert.deepEqual(getPaginationItems(1, 4), [1, 2, 3, 4]);
    assert.deepEqual(getPaginationItems(1, 10), [1, 2, '...', 10]);
  });
});
