/**
 * Tên tệp: Kiểm thử đơn vị API quản lý phim (adminMovieApi.test.js)
 * Chức năng: Kiểm thử chuẩn hóa dữ liệu Backend MovieAdminResponse và bộ lọc báo cáo.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const {
  buildMovieReportParams,
  formatReportPeriodLabel,
  mapBackendMovieToUi,
  resolveReportDateRange,
} = await import('./adminMovieApi.js');
const { MOVIE_STATUS } = await import('./movieMetadata.js');

describe('adminMovieApi - ánh xạ dữ liệu và bộ lọc báo cáo', () => {
  it('chuẩn hóa chính xác MovieAdminResponse từ Backend sang dữ liệu hiển thị UI', () => {
    const mapped = mapBackendMovieToUi({
      id: 7,
      tenPhim: 'Mai',
      posterUrl: 'https://example.com/mai.jpg',
      theLoai: ['Tâm lý', 'Tình cảm'],
      thoiLuong: 131,
      nhanTuoi: 'T18',
      ngayKhoiChieu: '2026-11-01',
      ngayKetThuc: '2026-11-30',
      dinhDang: '2D',
      tongSuatChieu: 12,
      trangThaiHienThi: 'DANG_CHIEU',
      trangThai: 1,
    });

    assert.equal(mapped.id, 7);
    assert.equal(mapped.code, 'PH007');
    assert.equal(mapped.title, 'Mai');
    assert.deepEqual(mapped.genres, ['Tâm lý', 'Tình cảm']);
    assert.equal(mapped.duration, 131);
    assert.equal(mapped.ageRating, 'T18');
    assert.deepEqual(mapped.formats, ['2D']);
    assert.equal(mapped.totalShowtimes, 12);
    assert.equal(mapped.status, MOVIE_STATUS.DANG_CHIEU);
    assert.equal(mapped.rawStatus, 1);
  });

  it('chuẩn hóa khoảng thời gian và tham số bộ lọc thống kê phim (6.16.1.1)', () => {
    assert.deepEqual(resolveReportDateRange('THANG', '2024-02', '2024-02'), {
      fromDate: '2024-02-01',
      toDate: '2024-02-29',
    });
    assert.deepEqual(resolveReportDateRange('ALL', '2026-01-01'), {
      fromDate: '2026-01-01',
      toDate: '2026-12-31',
    });
    assert.equal(formatReportPeriodLabel('ALL', '2026-01-01'), 'Năm 2026');
    assert.deepEqual(resolveReportDateRange('TUAN', '2026-12-06', '2026-12-06'), {
      fromDate: '2026-12-06',
      toDate: '2026-12-12',
    });
    assert.equal(formatReportPeriodLabel('TUAN', '2026-12-06', '2026-12-06'), '06/12/2026 – 12/12/2026');
    assert.ok(resolveReportDateRange('THANG', '2026-08', '2026-06').error);
    assert.equal(formatReportPeriodLabel('THANG', '2024-06', '2024-07'), '06/2024 – 07/2024');
    assert.deepEqual(
      buildMovieReportParams({
        mode: 'NGAY',
        from: '2026-12-01',
        to: '2026-12-05',
        cinemaId: '2',
        movieId: 'ALL',
      }).params,
      { timeType: 'NGAY', fromDate: '2026-12-01', toDate: '2026-12-05', cinemaId: 2 },
    );
  });
});
