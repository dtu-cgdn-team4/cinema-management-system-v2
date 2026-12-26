import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '@/layouts/AdminLayout';
import { errorMessage } from '@/services/apiClient';
import { ticketPriceApi } from '../api/ticketPriceApi';
import { days, money, seats } from '../weeklyPrices';

const listUrl = '/admin/ticket-prices';

export default function AdminTicketPriceEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [row, setRow] = useState(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    ticketPriceApi.getById(id, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setRow(data);
        setAmount(String(data.price));
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorMessage(err));
      });
    return () => controller.abort();
  }, [id]);

  const price = Number(amount);
  const label = row && `${days[row.applicableDays[0] - 1]} · ${seats[row.seatType]} · 2D`;

  async function save(event) {
    event.preventDefault();
    if (!amount || price < 1000 || price % 1000 || amount.length > 12) {
      setError('Nhập giá từ 1.000 đến 999.999.999.000 VND, theo bội số của 1.000.');
      return;
    }
    setSaving(true);
    try {
      await ticketPriceApi.update(row.id, { price });
      navigate(listUrl, { replace: true, state: { toast: `Đã lưu ${label} với giá ${money(price)} VND.` } });
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <AdminLayout activeNavKey="ticket-prices" breadcrumbs={[{ label: 'Giá vé', to: listUrl }, { label: 'Chỉnh sửa giá' }]}>
      <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-2xl">
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Chỉnh sửa giá vé</h1>
          {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          {!row ? (
            <div className="mt-5">{error ? <Link to={listUrl}>Quay lại bảng giá</Link> : 'Đang tải giá vé…'}</div>
          ) : (
            <form onSubmit={save} className="mt-4 space-y-4 sm:mt-5 sm:space-y-5">
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="font-semibold text-slate-900">{label}</h2>
                <p className="mt-1 text-sm text-slate-500">Cả ngày, hằng tuần · Giá hiện tại {money(row.price)} VND{row.seatType === 'GHE_DOI' && ' / cặp'}</p>
                <label className="mt-5 block text-sm font-semibold text-slate-700">
                  Giá vé mới (VND)
                  <input inputMode="numeric" disabled={saving} value={amount ? money(price) : ''}
                    onChange={(event) => {
                      const digits = event.target.value.replaceAll('.', '');
                      if (/^\d{0,12}$/.test(digits)) {
                        setAmount(digits);
                        setError('');
                      }
                    }}
                    className="mt-2 block w-full rounded-lg border border-slate-200 p-3 text-base outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100" />
                </label>
                <p className="mt-2 text-xs text-slate-500">Nhập theo bội số của 1.000 VND.</p>
              </section>
              <section className="flex flex-col gap-3 rounded-xl bg-[#151727] p-4 text-white sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:p-5">
                <div><h2 className="text-xs text-slate-300">Xem trước giá vé</h2><p className="mt-1 text-sm font-semibold">{label}</p></div>
                <strong className="text-xl tabular-nums wrap-anywhere">{amount ? money(price) : '—'} VND</strong>
              </section>
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Giá mới áp dụng sau khi lưu. Vé đã thanh toán giữ nguyên giá.</p>
              <div className="grid grid-cols-[1fr_1.6fr] gap-3 text-sm font-semibold sm:flex sm:justify-end">
                <button type="button" disabled={saving} onClick={() => navigate(listUrl)} className="rounded-lg border border-slate-200 bg-white min-h-11 px-2 py-3 sm:px-5">Hủy</button>
                <button disabled={saving || price === Number(row.price)} className="rounded-lg bg-rose-600 min-h-11 px-2 py-3 sm:px-5 text-white hover:bg-rose-700 disabled:opacity-50">
                  {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </AdminLayout>
  );
}
