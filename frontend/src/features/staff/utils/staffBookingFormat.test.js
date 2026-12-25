import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as staffBookingFormat from './staffBookingFormat.js';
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

  it('isAdminRole chỉ trả về true khi roleCode hoặc role là ADMIN', () => {
    assert.equal(staffBookingFormat.isAdminRole({ roleCode: 'ADMIN' }), true);
    assert.equal(staffBookingFormat.isAdminRole({ role: 'ADMIN' }), true);
    assert.equal(staffBookingFormat.isAdminRole({ roleCode: '', role: 'ADMIN' }), true);
    assert.equal(staffBookingFormat.isAdminRole({ roleCode: 'STAFF', role: 'ADMIN' }), false);
    assert.equal(staffBookingFormat.isAdminRole({ roleCode: 'STAFF' }), false);
    assert.equal(staffBookingFormat.isAdminRole({ role: 'NHAN_VIEN' }), false);
    assert.equal(staffBookingFormat.isAdminRole({ role: 'KHACH_HANG' }), false);
    assert.equal(staffBookingFormat.isAdminRole({}), false);
    assert.equal(staffBookingFormat.isAdminRole(null), false);
    assert.equal(staffBookingFormat.isAdminRole(undefined), false);
  });

  it('canPerformCounterActions chỉ cho phép STAFF hoặc NHAN_VIEN, chặn ADMIN và khách hàng', () => {
    assert.equal(staffBookingFormat.canPerformCounterActions({ roleCode: 'STAFF' }), true);
    assert.equal(staffBookingFormat.canPerformCounterActions({ role: 'NHAN_VIEN' }), true);
    assert.equal(staffBookingFormat.canPerformCounterActions({ roleCode: '', role: 'STAFF' }), true);
    assert.equal(staffBookingFormat.canPerformCounterActions({ roleCode: 'ADMIN' }), false);
    assert.equal(staffBookingFormat.canPerformCounterActions({ role: 'ADMIN' }), false);
    assert.equal(staffBookingFormat.canPerformCounterActions({ role: 'KHACH_HANG' }), false);
    assert.equal(staffBookingFormat.canPerformCounterActions({ roleCode: '' }), false);
    assert.equal(staffBookingFormat.canPerformCounterActions({}), false);
    assert.equal(staffBookingFormat.canPerformCounterActions(null), false);
    assert.equal(staffBookingFormat.canPerformCounterActions(undefined), false);
  });

  it('buildStaffBookingsQueryParams chuẩn hóa keyword, mặc định và chỉ gửi cinemaId khi isAdmin là true', () => {
    assert.deepEqual(staffBookingFormat.buildStaffBookingsQueryParams({}), {
      status: 'ALL',
      page: 0,
      size: 6,
    });

    assert.deepEqual(
      staffBookingFormat.buildStaffBookingsQueryParams({
        keyword: '  VE-01  ',
        status: 'PENDING',
        cinemaId: '1002',
        isAdmin: false,
        page: 1,
        size: 10,
      }),
      {
        keyword: 'VE-01',
        status: 'PENDING',
        page: 1,
        size: 10,
      },
    );

    assert.deepEqual(
      staffBookingFormat.buildStaffBookingsQueryParams({
        keyword: '   ',
        status: 'ALL',
        cinemaId: 0,
        isAdmin: false,
      }),
      {
        status: 'ALL',
        page: 0,
        size: 6,
      },
    );

    assert.deepEqual(
      staffBookingFormat.buildStaffBookingsQueryParams({
        keyword: '0905123456',
        status: 'COLLECTED',
        cinemaId: '1002',
        isAdmin: true,
        page: 2,
        size: 20,
      }),
      {
        keyword: '0905123456',
        status: 'COLLECTED',
        cinemaId: 1002,
        page: 2,
        size: 20,
      },
    );

    assert.deepEqual(
      staffBookingFormat.buildStaffBookingsQueryParams({
        cinemaId: '',
        isAdmin: true,
      }),
      {
        status: 'ALL',
        page: 0,
        size: 6,
      },
    );

    assert.deepEqual(
      staffBookingFormat.buildStaffBookingsQueryParams({
        cinemaId: null,
        isAdmin: true,
      }),
      {
        status: 'ALL',
        page: 0,
        size: 6,
      },
    );
  });

  it('validateReprintReason kiểm tra mã lý do và độ dài chi tiết khi chọn KHAC', () => {
    assert.ok(staffBookingFormat.validateReprintReason('', ''));
    assert.ok(staffBookingFormat.validateReprintReason('INVALID', ''));
    assert.equal(staffBookingFormat.validateReprintReason('KET_GIAY', ''), '');
    assert.equal(staffBookingFormat.validateReprintReason('MO_QR', 'Mực mờ'), '');
    assert.ok(staffBookingFormat.validateReprintReason('KHAC', 'abc'));
    assert.equal(staffBookingFormat.validateReprintReason('KHAC', 'Khách quên vé ở xe'), '');
    assert.ok(staffBookingFormat.validateReprintReason('KET_GIAY', 'a'.repeat(501)));
  });

  it('trả về nhãn tiếng Việt chuẩn cho lý do in lại và loại cảnh báo', () => {
    assert.equal(staffBookingFormat.getReprintReasonLabel('KET_GIAY'), 'Kẹt giấy / lỗi máy in');
    assert.equal(staffBookingFormat.getAlertTypeLabel('NHAN_VIEN_VUOT_NGUONG'), 'Nhân viên vượt ngưỡng ngày');
    assert.equal(staffBookingFormat.getAlertTypeLabel('DON_VE_VUOT_NGUONG'), 'Đơn in lại nhiều lần');
    assert.equal(staffBookingFormat.getAlertTypeLabel('CA_HAI'), 'Vượt ngưỡng nhân viên & đơn');
    assert.equal(staffBookingFormat.formatDateTimeFull('2026-11-25T18:05:00'), '18:05 25/11/2026');
  });
});
