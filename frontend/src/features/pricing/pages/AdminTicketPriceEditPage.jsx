import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Check, Loader2 } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import { errorMessage } from '@/services/apiClient';
import { ticketPriceApi } from '../api/ticketPriceApi';

const DAYS = [
  { value: 1, label: 'Thứ 2', short: 'T2' },
  { value: 2, label: 'Thứ 3', short: 'T3' },
  { value: 3, label: 'Thứ 4', short: 'T4' },
  { value: 4, label: 'Thứ 5', short: 'T5' },
  { value: 5, label: 'Thứ 6', short: 'T6' },
  { value: 6, label: 'Thứ 7', short: 'T7' },
  { value: 7, label: 'Chủ nhật', short: 'CN' },
];

const EMPTY_FORM = {
  name: '',
  seatType: 'THUONG',
  format: '2D',
  applicableDays: [],
  startTime: '00:00:00',
  endTime: '23:59:59',
  price: '',
  effectiveStartDate: '',
  effectiveEndDate: '',
  condition: '',
  status: 'ACTIVE',
};

const STATUS_LABELS = {
  ACTIVE: 'Đang áp dụng',
  DRAFT: 'Bản nháp',
  PAUSED: 'Tạm dừng',
};

const inputClass = 'mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100';
const labelClass = 'text-xs font-semibold text-slate-700';

function timeForInput(value) {
  return typeof value === 'string' ? value.slice(0, 5) : '';
}

function displayDays(days) {
  const selected = DAYS.filter((day) => days.includes(day.value)).map((day) => day.label);
  if (selected.length === 0) return 'Chưa chọn ngày áp dụng';
  if (selected.length === 7) return 'Hằng ngày';
  return selected.join(', ');
}

function displayPrice(value) {
  const number = Number(value);
  return Number.isFinite(number) ? new Intl.NumberFormat('vi-VN').format(number) : '0';
}

export default function AdminTicketPriceEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    ticketPriceApi.getById(id, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setForm({
          name: data.name ?? '',
          seatType: data.seatType ?? 'THUONG',
          format: data.format ?? '2D',
          applicableDays: Array.isArray(data.applicableDays) ? data.applicableDays : [],
          startTime: data.startTime ?? '00:00:00',
          endTime: data.endTime ?? '23:59:59',
          price: data.price != null ? String(data.price) : '',
          effectiveStartDate: data.effectiveStartDate ?? '',
          effectiveEndDate: data.effectiveEndDate ?? '',
          condition: data.condition ?? '',
          status: data.status ?? 'ACTIVE',
        });
      })
      .catch((err) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  const daySummary = useMemo(() => displayDays(form.applicableDays), [form.applicableDays]);
  const handleChange = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError('');
  };

  const toggleDay = (day) => {
    setForm((current) => ({
      ...current,
      applicableDays: current.applicableDays.includes(day)
        ? current.applicableDays.filter((value) => value !== day)
        : [...current.applicableDays, day].sort((a, b) => a - b),
    }));
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.applicableDays.length || !form.price || Number(form.price) < 1000) {
      setError('Vui lòng nhập tên, chọn ngày áp dụng và nhập giá vé từ 1.000 VND.');
      return;
    }
    if (Number(form.price) % 1000 !== 0) {
      setError('Giá vé phải là bội số của 1.000 VND.');
      return;
    }
    if (form.endTime <= form.startTime) {
      setError('Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    if (form.effectiveStartDate && form.effectiveEndDate && form.effectiveEndDate < form.effectiveStartDate) {
      setError('Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const updated = await ticketPriceApi.update(id, {
        ...form,
        name: form.name.trim(),
        startTime: form.startTime.length === 5 ? `${form.startTime}:00` : form.startTime,
        endTime: form.endTime.length === 5 ? `${form.endTime}:00` : form.endTime,
        price: Number(form.price),
        effectiveStartDate: form.effectiveStartDate || null,
        effectiveEndDate: form.effectiveEndDate || null,
        condition: form.condition.trim() || null,
      });
      navigate('/admin/ticket-prices', {
        replace: true,
        state: { toast: { type: 'success', title: `Đã cập nhật cấu hình “${updated?.name ?? form.name}”` } },
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      activeNavKey="ticket-prices"
      breadcrumbs={[
        { label: 'Giá vé', to: '/admin/ticket-prices' },
        { label: 'Chỉnh sửa cấu hình' },
      ]}
    >
      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
        <div className="mx-auto w-full max-w-5xl pb-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Chỉnh sửa cấu hình giá vé</h1>
              <p className="mt-1 text-sm text-slate-500">Cập nhật giá, loại ghế và lịch áp dụng cho cấu hình này.</p>
            </div>
            {!loading && !loadError && (
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                form.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : form.status === 'DRAFT'
                  ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'
              }`}>
                {STATUS_LABELS[form.status]}
              </span>
            )}
          </div>

          {loading ? (
            <div className="mt-6 flex min-h-48 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-rose-600" /> Đang tải cấu hình giá vé...
            </div>
          ) : loadError ? (
            <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700" role="alert">
              {loadError}
              <button type="button" onClick={() => navigate('/admin/ticket-prices')} className="mt-4 block font-semibold underline">
                Quay lại danh sách giá vé
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {error && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <h2 className="mb-4 text-sm font-bold text-slate-900">Thông tin cấu hình</h2>
                <div className="grid gap-x-3.5 gap-y-4 md:grid-cols-2">
                  <label className="md:col-span-2">
                    <span className={labelClass}>Tên cấu hình</span>
                    <input className={inputClass} value={form.name} maxLength={120} onChange={(e) => handleChange('name', e.target.value)} placeholder="Ví dụ: Ngày thường, trước 17:00" />
                  </label>
                  <label>
                    <span className={labelClass}>Loại ghế</span>
                    <select className={inputClass} value={form.seatType} onChange={(e) => handleChange('seatType', e.target.value)}>
                      <option value="THUONG">Thường</option>
                      <option value="VIP">VIP</option>
                      <option value="GHE_DOI">Ghế đôi</option>
                      <option value="PREMIUM">Premium</option>
                    </select>
                  </label>
                  <label>
                    <span className={labelClass}>Định dạng</span>
                    <select className={inputClass} value={form.format} onChange={(e) => handleChange('format', e.target.value)}>
                      <option value="2D">2D</option>
                      <option value="3D">3D</option>
                    </select>
                  </label>

                  <fieldset className="md:col-span-2">
                    <legend className={labelClass}>Ngày áp dụng</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {DAYS.map((day) => {
                        const selected = form.applicableDays.includes(day.value);
                        return (
                          <button
                            key={day.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleDay(day.value)}
                            className={`inline-flex h-9 min-w-11 items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
                              selected ? 'border-rose-600 bg-rose-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-rose-300'
                            }`}
                          >
                            {selected && <Check className="h-3.5 w-3.5" />}{day.short}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500">{daySummary}</p>
                  </fieldset>

                  <label>
                    <span className={labelClass}>Giờ bắt đầu</span>
                    <input type="time" className={inputClass} value={timeForInput(form.startTime)} onChange={(e) => handleChange('startTime', e.target.value)} />
                  </label>
                  <label>
                    <span className={labelClass}>Giờ kết thúc</span>
                    <input type="time" className={inputClass} value={timeForInput(form.endTime)} onChange={(e) => handleChange('endTime', e.target.value)} />
                  </label>
                  <label className="md:col-span-2">
                    <span className={labelClass}>Giá vé (VND)</span>
                    <input type="number" min="1000" step="1000" inputMode="numeric" className={inputClass} value={form.price} onChange={(e) => handleChange('price', e.target.value)} placeholder="75.000" />
                    <span className="mt-1 block text-[11px] text-slate-400">Nhập theo bội số 1.000 VND.</span>
                  </label>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <h2 className="mb-4 text-sm font-bold text-slate-900">Thời gian áp dụng</h2>
                <div className="grid gap-3.5 md:grid-cols-2">
                  <label>
                    <span className={labelClass}>Ngày bắt đầu</span>
                    <input type="date" className={inputClass} value={form.effectiveStartDate} onChange={(e) => handleChange('effectiveStartDate', e.target.value)} />
                    <span className="mt-1 block text-[11px] text-slate-400">Để trống nếu không giới hạn ngày bắt đầu.</span>
                  </label>
                  <label>
                    <span className={labelClass}>Ngày kết thúc</span>
                    <input type="date" className={inputClass} value={form.effectiveEndDate} onChange={(e) => handleChange('effectiveEndDate', e.target.value)} />
                    <span className="mt-1 block text-[11px] text-slate-400">Để trống nếu không giới hạn ngày kết thúc.</span>
                  </label>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-bold text-slate-900">Điều kiện áp dụng</h2>
                  <span className="text-[11px] text-slate-400">Không bắt buộc</span>
                </div>
                <textarea
                  className="mt-3 min-h-20 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
                  value={form.condition}
                  maxLength={1000}
                  onChange={(e) => handleChange('condition', e.target.value)}
                  placeholder="Ví dụ: Chỉ áp dụng khi xuất trình thẻ sinh viên còn hiệu lực."
                />
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-bold text-slate-900">Xem trước giá vé</h2>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    Trạng thái
                    <select className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs" value={form.status} onChange={(e) => handleChange('status', e.target.value)}>
                      <option value="ACTIVE">Đang áp dụng</option>
                      <option value="DRAFT">Bản nháp</option>
                      <option value="PAUSED">Tạm dừng</option>
                    </select>
                  </label>
                </div>
                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-h-20 flex-1 items-center justify-between gap-4 rounded-xl bg-[#151727] px-4 py-3 text-white">
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-300">Galaxy Cinema</p>
                      <p className="mt-1 truncate text-xs font-bold">{form.name || 'Tên cấu hình'}</p>
                      <p className="mt-1 text-[10px] text-slate-300">{form.seatType === 'THUONG' ? 'Ghế thường' : form.seatType === 'GHE_DOI' ? 'Ghế đôi' : form.seatType} · {form.format}</p>
                      <p className="text-[10px] text-slate-400">{daySummary}{form.startTime ? `, ${timeForInput(form.startTime)}` : ''}</p>
                    </div>
                    <div className="shrink-0 border-l border-white/15 pl-4 text-right">
                      <p className="text-lg font-bold">{displayPrice(form.price)}</p>
                      <p className="text-[9px] text-slate-400">VND</p>
                    </div>
                  </div>
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-700 sm:max-w-[260px]">
                    Giá mới chỉ áp dụng cho suất chiếu phù hợp sau khi lưu.
                  </p>
                </div>
              </section>

              <div className="sticky bottom-0 flex justify-end gap-2 border-t border-slate-200 bg-[#F5F6F8]/95 py-3 backdrop-blur">
                <button type="button" onClick={() => navigate('/admin/ticket-prices')} className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60">
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </AdminLayout>
  );
}
