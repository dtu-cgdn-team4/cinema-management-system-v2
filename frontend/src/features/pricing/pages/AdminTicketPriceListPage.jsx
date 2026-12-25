import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Pencil, Ticket } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import { errorMessage } from '@/services/apiClient';
import { ticketPriceApi } from '../api/ticketPriceApi';
import { days, money, seats } from '../weeklyPrices';

export default function AdminTicketPriceListPage() {
  const { state } = useLocation();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(state?.toast);

  useEffect(() => {
    const controller = new AbortController();
    ticketPriceApi.getAll(controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setItems(rows);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorMessage(err));
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <AdminLayout activeNavKey="ticket-prices" breadcrumbs={[{ label: 'Giá vé' }]}>
      <main className="min-h-0 flex-1 overflow-y-auto px-3 py-4 min-[375px]:px-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-5xl">
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Bảng giá vé theo tuần</h1>
          <p className="mt-2 text-sm text-slate-500">Chọn một mức giá để chỉnh sửa. Giá gốc áp dụng cả ngày theo thứ của suất chiếu.</p>
          {toast && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{toast}</p>}
          <section className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm sm:mt-6">
            <div className="flex items-center gap-2 px-3 py-3 font-semibold text-slate-900 sm:px-5 sm:py-4">
              <Ticket size={19} className="text-rose-600" /> Giá vé 2D
              <span className="ml-auto text-xs font-medium text-slate-500">Đơn vị VND</span>
            </div>
            {error ? <p role="alert" className="p-5 text-rose-700">{error}</p> : !items ? (
              <p className="p-5 text-slate-500">Đang tải bảng giá…</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full table-fixed text-xs min-[375px]:text-[13px] sm:text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th scope="col" className="w-[21%] py-3 pl-2 text-left sm:w-1/4 sm:pl-5"><span className="sm:hidden">Ngày</span><span className="hidden sm:inline">Ngày chiếu</span></th>
                      {Object.values(seats).map((label) => <th key={label} scope="col">
                        <span className="min-[420px]:hidden">{label.replace('Ghế ', '')}</span>
                        <span className="hidden min-[420px]:inline">{label}</span>
                      </th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {days.map((day, index) => (
                      <tr key={day} className="border-t border-slate-100">
                        <th scope="row" className={`py-3 pl-2 text-left font-semibold sm:py-4 sm:pl-5 ${index >= 5 ? 'text-rose-600' : 'text-slate-700'}`}>
                          <span className="min-[420px]:hidden" aria-hidden="true">{index === 6 ? 'CN' : `T${index + 2}`}</span>
                          <span className="max-[420px]:sr-only">{day}</span>
                        </th>
                        {Object.entries(seats).map(([type, label]) => {
                          const row = items.find((item) => item.seatType === type && item.applicableDays[0] === index + 1);
                          return (
                            <td key={type} className="text-center">
                              {row ? (
                                <Link to={`/admin/ticket-prices/${row.id}/edit`}
                                  aria-label={`Sửa giá ${day}, ${label}, ${money(row.price)} đồng`}
                                  className="inline-flex min-h-11 w-full max-w-full items-center justify-center gap-1 rounded-lg px-1 py-2 font-semibold text-slate-800 tabular-nums hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-rose-600 sm:gap-2 sm:font-medium lg:min-h-0 lg:w-auto lg:gap-3 lg:px-3">
                                  <span className="min-w-0 wrap-anywhere">{money(row.price)}</span>
                                  <Pencil size={14} className="hidden shrink-0 text-slate-400 min-[375px]:block max-sm:size-3" />
                                </Link>
                              ) : <span className="text-rose-700">Thiếu giá</span>}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <p className="mt-4 text-xs leading-5 text-slate-500">Giá ghế đôi tính theo cặp. Các chương trình giảm giá được quản lý tại mục Khuyến mãi.</p>
        </div>
      </main>
    </AdminLayout>
  );
}
