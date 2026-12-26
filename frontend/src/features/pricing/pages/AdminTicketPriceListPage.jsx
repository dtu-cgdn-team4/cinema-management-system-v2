import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, Loader2, Pencil, Search, Trash2 } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import { errorMessage } from '@/services/apiClient';
import { ticketPriceApi } from '../api/ticketPriceApi';

const STATUS_LABELS = { ACTIVE: 'Đang áp dụng', DRAFT: 'Bản nháp', PAUSED: 'Tạm dừng' };
const STATUS_STYLES = {
  ACTIVE: 'bg-emerald-50 text-emerald-700',
  DRAFT: 'bg-amber-50 text-amber-700',
  PAUSED: 'bg-slate-100 text-slate-600',
};

const money = (value) => new Intl.NumberFormat('vi-VN').format(Number(value) || 0);
const seatLabel = (type) => ({ THUONG: 'Thường', VIP: 'VIP', GHE_DOI: 'Ghế đôi', PREMIUM: 'Premium' })[type] ?? type;
const dayLabel = (day) => ({ 1: 'Thứ 2', 2: 'Thứ 3', 3: 'Thứ 4', 4: 'Thứ 5', 5: 'Thứ 6', 6: 'Thứ 7', 7: 'Chủ nhật' })[day];

export default function AdminTicketPriceListPage() {
  const location = useLocation();
  const [items, setItems] = useState([]);
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(location.state?.toast?.title ?? '');

  useEffect(() => {
    const controller = new AbortController();
    ticketPriceApi.getAll(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setItems(Array.isArray(result) ? result : []);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const counts = useMemo(() => ({
    ACTIVE: items.filter((item) => item.status === 'ACTIVE').length,
    DRAFT: items.filter((item) => item.status === 'DRAFT').length,
    PAUSED: items.filter((item) => item.status === 'PAUSED').length,
  }), [items]);
  const filtered = useMemo(() => items.filter((item) => {
    const matchesText = !keyword.trim() || item.name?.toLowerCase().includes(keyword.trim().toLowerCase());
    return matchesText && (statusFilter === 'ALL' || item.status === statusFilter);
  }), [items, keyword, statusFilter]);

  const handleDelete = async (item) => {
    const confirmed = window.confirm(`Xóa cấu hình “${item.name}”? Cấu hình sẽ không còn xuất hiện trong danh sách và không áp dụng cho suất chiếu mới.`);
    if (!confirmed) return;
    setDeletingId(item.id);
    setError('');
    try {
      await ticketPriceApi.delete(item.id);
      setItems((current) => current.filter((price) => price.id !== item.id));
      setToast(`Đã xóa cấu hình “${item.name}”`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AdminLayout activeNavKey="ticket-prices" breadcrumbs={[{ label: 'Giá vé' }]}>
      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
        <div className="mx-auto w-full max-w-6xl pb-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Bảng giá vé &amp; Cấu hình giá vé</h1>
          <p className="mt-1 text-sm text-slate-500">Quản lý giá theo loại ghế, định dạng phim và khung giờ.</p>

          {toast && <div role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{toast}</div>}

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              ['ACTIVE', 'Đang áp dụng', 'border-emerald-200 text-emerald-700'],
              ['DRAFT', 'Bản nháp', 'border-amber-200 text-amber-700'],
              ['PAUSED', 'Tạm dừng', 'border-slate-200 text-slate-600'],
            ].map(([key, label, style]) => (
              <div key={key} className={`rounded-xl border bg-white p-4 ${style}`}>
                <p className="text-xs font-semibold">{label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{counts[key]}</p>
                <p className="mt-1 text-[11px] text-slate-400">cấu hình</p>
              </div>
            ))}
          </div>

          <section className="mt-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="Tìm theo tên cấu hình" className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-xs outline-none focus:border-rose-400" />
              </label>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700">
                <option value="ALL">Tất cả trạng thái</option>
                <option value="ACTIVE">Đang áp dụng</option>
                <option value="DRAFT">Bản nháp</option>
                <option value="PAUSED">Tạm dừng</option>
              </select>
            </div>

            {loading ? (
              <div className="flex min-h-44 items-center justify-center gap-2 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin text-rose-600" />Đang tải cấu hình...</div>
            ) : error ? (
              <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-rose-50 p-4 text-sm text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500">
                    <tr>
                      <th className="rounded-l-lg px-3 py-3">Tên cấu hình</th>
                      <th className="px-3 py-3">Loại ghế</th>
                      <th className="px-3 py-3">Định dạng</th>
                      <th className="px-3 py-3">Giá vé</th>
                      <th className="px-3 py-3">Trạng thái</th>
                      <th className="rounded-r-lg px-3 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-3.5">
                          <p className="font-semibold text-slate-800">{item.name}</p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {(item.applicableDays ?? []).map(dayLabel).join(', ')} · {String(item.startTime ?? '').slice(0, 5)}–{String(item.endTime ?? '').slice(0, 5)}
                          </p>
                        </td>
                        <td className="px-3 py-3.5 text-slate-600">{seatLabel(item.seatType)}</td>
                        <td className="px-3 py-3.5 text-slate-600">{item.format}</td>
                        <td className="px-3 py-3.5 font-bold text-slate-800">{money(item.price)} đ</td>
                        <td className="px-3 py-3.5"><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${STATUS_STYLES[item.status]}`}>{STATUS_LABELS[item.status]}</span></td>
                        <td className="px-3 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Link to={`/admin/ticket-prices/${item.id}/edit`} className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700"><Pencil className="h-3.5 w-3.5" />Chỉnh sửa</Link>
                            <button type="button" disabled={deletingId === item.id} onClick={() => handleDelete(item)} className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50">
                              {deletingId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                              Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!filtered.length && <tr><td colSpan="6" className="py-12 text-center text-sm text-slate-400">Không có cấu hình phù hợp.</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </AdminLayout>
  );
}
