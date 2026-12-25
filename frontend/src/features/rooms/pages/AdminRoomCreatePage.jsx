import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, RefreshCw, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '@/layouts/AdminLayout';
import { errorMessage } from '@/services/apiClient';
import {
  createAdminRoom,
  extractFieldErrors,
  fetchActiveCinemas,
} from '../api/adminRoomApi';
import {
  buildPreviewMatrix,
  computeTotalSeats,
  CREATE_FAILED_MSG,
  CREATE_SUCCESS_MSG,
  groupCinemasByCity,
  MAX_COLS,
  MAX_ROOM_NAME,
  MAX_ROWS,
  MIN_COLS,
  MIN_ROWS,
  NO_CREATE_PERMISSION_MSG,
  validateCreateRoomForm,
} from '../utils/roomHelpers';

const numberFormat = new Intl.NumberFormat('vi-VN');

export default function AdminRoomCreatePage() {
  const navigate = useNavigate();

  const [cinemas, setCinemas] = useState([]);
  const [cinemaError, setCinemaError] = useState('');
  const [cinemaRefreshKey, setCinemaRefreshKey] = useState(0);
  const [form, setForm] = useState({
    rapId: '',
    tenPhong: '',
    soHang: '',
    soGheMoiHang: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetchActiveCinemas()
      .then((list) => {
        if (!active) return;
        const items = Array.isArray(list) ? list : [];
        setCinemas(items);
        setCinemaError('');
        if (items.length === 1) {
          setForm((prev) => (prev.rapId ? prev : { ...prev, rapId: String(items[0].id) }));
        }
      })
      .catch((err) => {
        if (!active) return;
        setCinemas([]);
        setCinemaError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [cinemaRefreshKey]);

  const handleRetryCinemas = () => {
    setCinemaError('');
    setCinemaRefreshKey((k) => k + 1);
  };

  const totalSeats = useMemo(
    () => computeTotalSeats(form.soHang, form.soGheMoiHang),
    [form.soHang, form.soGheMoiHang],
  );
  const preview = useMemo(
    () => buildPreviewMatrix(form.soHang, form.soGheMoiHang),
    [form.soHang, form.soGheMoiHang],
  );
  const cinemaGroups = useMemo(() => groupCinemasByCity(cinemas), [cinemas]);

  const handleChange = (field) => (event) => {
    const { value } = event.target;
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
    setSubmitError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');

    const { errors, payload } = validateCreateRoomForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      await createAdminRoom(payload);
      navigate('/admin/rooms', {
        state: { toast: { type: 'success', title: CREATE_SUCCESS_MSG } },
      });
    } catch (err) {
      const status = err?.response?.status;
      if (status === 403) {
        setSubmitError(err?.response?.data?.message || NO_CREATE_PERMISSION_MSG);
        return;
      }
      const apiErrors = extractFieldErrors(err);
      if (Object.keys(apiErrors).length > 0) {
        setFieldErrors(apiErrors);
        return;
      }
      setSubmitError(CREATE_FAILED_MSG);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field) =>
    `mt-1.5 h-10 w-full rounded-lg border bg-white px-3 text-xs text-slate-900 outline-none transition ${
      fieldErrors[field] ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-[#E11D48]'
    }`;

  return (
    <AdminLayout
      activeNavKey="rooms"
      breadcrumbs={[
        { label: 'Phòng chiếu', to: '/admin/rooms' },
        { label: 'Thêm phòng chiếu' },
      ]}
    >
      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#171b26]">Thêm phòng chiếu</h1>
              <p className="mt-1 text-xs text-[#667085]">
                Khởi tạo phòng chiếu mới và tự động sinh toàn bộ sơ đồ ghế thường
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/admin/rooms')}
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <ArrowLeft className="h-4 w-4" />
              Quay lại
            </button>
          </div>

          {cinemaError && (
            <div
              role="alert"
              className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800"
            >
              <span>Không tải được danh sách rạp: {cinemaError}</span>
              <button
                type="button"
                onClick={handleRetryCinemas}
                className="inline-flex shrink-0 items-center gap-1.5 font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Thử lại
              </button>
            </div>
          )}

          {submitError && (
            <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {submitError}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-5 rounded-[14px] border border-[#eaecf0] bg-white p-6 shadow-[0_2px_8px_-5px_#10182824]"
          >
            <div>
              <label htmlFor="room-cinema" className="block text-xs font-semibold text-slate-700">
                Rạp chiếu <span className="text-rose-600">*</span>
              </label>
              <select
                id="room-cinema"
                value={form.rapId}
                onChange={handleChange('rapId')}
                className={inputClass('rapId')}
              >
                <option value="">-- Chọn rạp --</option>
                {cinemaGroups.map((group) => (
                  <optgroup key={group.city} label={group.city}>
                    {group.cinemas.map((cinema) => (
                      <option key={cinema.id} value={String(cinema.id)}>
                        {cinema.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {fieldErrors.rapId && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.rapId}</p>}
            </div>

            <div>
              <label htmlFor="room-name" className="block text-xs font-semibold text-slate-700">
                Tên phòng chiếu <span className="text-rose-600">*</span>
              </label>
              <input
                id="room-name"
                type="text"
                maxLength={MAX_ROOM_NAME}
                value={form.tenPhong}
                onChange={handleChange('tenPhong')}
                placeholder="Ví dụ: Phòng 01"
                className={inputClass('tenPhong')}
              />
              {fieldErrors.tenPhong && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.tenPhong}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="room-rows" className="block text-xs font-semibold text-slate-700">
                  Số hàng ghế ({MIN_ROWS}–{MAX_ROWS}) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="room-rows"
                  type="number"
                  min={MIN_ROWS}
                  max={MAX_ROWS}
                  step={1}
                  value={form.soHang}
                  onChange={handleChange('soHang')}
                  placeholder="1 - 26 (A đến Z)"
                  className={inputClass('soHang')}
                />
                {fieldErrors.soHang && <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.soHang}</p>}
              </div>

              <div>
                <label htmlFor="room-cols" className="block text-xs font-semibold text-slate-700">
                  Số ghế mỗi hàng ({MIN_COLS}–{MAX_COLS}) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="room-cols"
                  type="number"
                  min={MIN_COLS}
                  max={MAX_COLS}
                  step={1}
                  value={form.soGheMoiHang}
                  onChange={handleChange('soGheMoiHang')}
                  placeholder="1 - 50"
                  className={inputClass('soGheMoiHang')}
                />
                {fieldErrors.soGheMoiHang && (
                  <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.soGheMoiHang}</p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <span className="block text-[11px] font-medium text-slate-500">Tổng số ghế</span>
              <span className="mt-0.5 block text-lg font-bold text-slate-900">
                {totalSeats !== null ? `${numberFormat.format(totalSeats)} ghế` : '—'}
              </span>
            </div>

            {preview && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">Xem trước sơ đồ ghế</span>
                  <span className="text-[11px] text-slate-500">
                    {preview.rows} hàng (A–{preview.lastRowLabel}) × {preview.cols} ghế/hàng · Mặc định: Ghế thường
                  </span>
                </div>

                <div className="overflow-x-auto pb-1">
                  <div className="mx-auto flex w-max flex-col items-center gap-1.5">
                    <div className="mb-1.5 w-full min-w-[160px] rounded-full bg-slate-200 py-1 text-center text-[10px] font-semibold tracking-widest text-slate-600 uppercase">
                      Màn hình chiếu
                    </div>
                    {preview.rowLabels.map((rowLabel) => (
                      <div key={rowLabel} className="flex items-center gap-2">
                        <span className="w-4 text-right text-[10px] font-semibold text-slate-400">
                          {rowLabel}
                        </span>
                        <div className="flex items-center gap-1">
                          {Array.from({ length: preview.shownCols }, (_, idx) => (
                            <span
                              key={idx}
                              aria-hidden="true"
                              className="h-3 w-3 shrink-0 rounded-[2px] border border-slate-300 bg-white"
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {(preview.truncatedRows || preview.truncatedCols) && (
                  <p className="mt-2.5 text-[11px] text-slate-500">
                    Đang hiển thị thu gọn {preview.shownRows}/{preview.rows} hàng × {preview.shownCols}/{preview.cols} cột (khi lưu sẽ tạo đủ {numberFormat.format(totalSeats)} ghế).
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 border-t border-[#edf0f3] pt-4">
              <button
                type="button"
                onClick={() => navigate('/admin/rooms')}
                disabled={submitting}
                className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Quay lại
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#E11D48] px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#BE123C] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {submitting ? 'Đang lưu...' : 'Lưu'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </AdminLayout>
  );
}
