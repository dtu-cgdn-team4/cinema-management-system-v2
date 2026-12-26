import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, RotateCw } from 'lucide-react';
import { getTicketPrices } from '../api/ticketPriceApi';
import standardSeatsImage from '@/assets/pricing/standard-seats.jpg';
import vipSeatsImage from '@/assets/pricing/vip-seats.jpg';
import coupleSeatsImage from '@/assets/pricing/couple-seats.jpg';

const PERIODS = [
  { id: 'weekday', label: 'Ngày thường', days: [1, 2, 3, 4, 5] },
  { id: 'weekend', label: 'Cuối tuần', days: [6, 7] },
  { id: 'holiday', label: 'Ngày lễ', days: [] },
];

const SEAT_INFO = {
  THUONG: { name: 'Ghế thường', description: 'Thoải mái cho mọi hành trình', badge: 'Phổ biến', image: standardSeatsImage },
  VIP: { name: 'Ghế VIP', description: 'Không gian rộng rãi, vị trí đẹp', badge: 'Được yêu thích', image: vipSeatsImage },
  GHE_DOI: { name: 'Ghế đôi', description: 'Không gian riêng tư dành cho hai người', badge: 'Cho 2 khách', image: coupleSeatsImage },
};

const formatVnd = (amount) => amount == null
  ? 'Liên hệ rạp'
  : `${new Intl.NumberFormat('vi-VN').format(amount)} đ`;

const priceFor = (day, seatType) => day?.prices?.[seatType];

function periodSummary(days, seatType) {
  const prices = days.map((day) => priceFor(day, seatType)).filter(Number.isFinite);
  if (!prices.length) return null;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatVnd(min) : `${formatVnd(min)} – ${formatVnd(max)}`;
}

export default function TicketPricesPage() {
  const [days, setDays] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState('weekday');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getTicketPrices({ signal: controller.signal })
      .then((response) => setDays(response?.days ?? []))
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err.response?.data?.message || 'Không thể tải bảng giá vé. Vui lòng thử lại.');
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);

  const activePeriod = PERIODS.find((period) => period.id === selectedPeriod) ?? PERIODS[0];
  const visibleDays = useMemo(
    () => days.filter((day) => activePeriod.days.includes(day.dayOfWeek)),
    [activePeriod, days],
  );
  const weekdayDays = useMemo(() => days.filter((day) => day.dayOfWeek >= 1 && day.dayOfWeek <= 5), [days]);
  const weekendDays = useMemo(() => days.filter((day) => day.dayOfWeek === 6 || day.dayOfWeek === 7), [days]);

  return (
    <div className="mx-auto w-full max-w-304 px-4 py-6 sm:px-6 sm:py-8 xl:px-0">
      <nav aria-label="Đường dẫn" className="mb-8 flex items-center gap-2 text-xs text-muted">
        <Link to="/trang-chu" className="hover:text-white">Trang chủ</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span className="text-white">Bảng giá vé</span>
      </nav>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Bảng giá vé</h1>
          <p className="mt-2 text-sm text-muted">Chọn loại ghế phù hợp và xem mức giá tham khảo trước khi đặt vé.</p>
        </div>
        <span className="pb-1 text-xs font-medium text-amber-300">Giá vé được tính theo ngày chiếu</span>
      </div>

      <section aria-label="Chọn nhóm ngày" className="mb-5 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs text-muted">Ngày xem phim</span>
        {PERIODS.map((period) => (
          <button
            key={period.id}
            type="button"
            aria-pressed={selectedPeriod === period.id}
            onClick={() => setSelectedPeriod(period.id)}
            className={`min-h-9 rounded-full px-4 text-xs font-semibold transition ${selectedPeriod === period.id ? 'bg-brand text-white' : 'border border-line bg-card text-muted hover:text-white'}`}
          >
            {period.label}
          </button>
        ))}
      </section>

      <p className="mb-5 rounded-xl border border-rose-900/30 bg-rose-950/35 px-4 py-3 text-xs leading-5 text-rose-200/80">
        Giá vé có thể thay đổi theo rạp, suất chiếu và ưu đãi. Giá cuối cùng sẽ được hiển thị khi bạn chọn ghế.
      </p>

      {loading ? (
        <div role="status" aria-label="Đang tải bảng giá" className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((item) => <div key={item} className="h-48 animate-pulse rounded-2xl border border-line bg-surface" />)}
        </div>
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-line bg-surface px-5 py-10 text-center text-sm text-rose-200">
          <p>{error}</p>
          <button type="button" onClick={() => setReload((value) => value + 1)} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-card px-4 font-semibold text-white">
            <RotateCw size={15} /> Thử lại
          </button>
        </div>
      ) : days.length === 0 ? (
        <div role="status" className="rounded-2xl border border-line bg-surface px-5 py-10 text-center text-sm text-muted">Hiện chưa có dữ liệu giá vé.</div>
      ) : (
        <>
          <section aria-label="Các loại ghế" className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(SEAT_INFO).map(([type, seat]) => (
              <article key={type} className="overflow-hidden rounded-2xl border border-line bg-surface p-3.5 sm:p-4">
                <img
                  src={seat.image}
                  alt={seat.name}
                  className="mb-3 h-40 w-full rounded-xl object-cover sm:h-44"
                  loading="lazy"
                />
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${type === 'VIP' ? 'bg-amber-400/10 text-amber-300' : type === 'GHE_DOI' ? 'bg-rose-400/10 text-rose-300' : 'bg-emerald-400/10 text-emerald-300'}`}>{seat.badge}</span>
                <div className="mt-2 flex items-end justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold">{seat.name}</h2>
                    <p className="mt-1 text-xs text-muted">{seat.description}</p>
                    <p className="mt-2 text-[11px] text-muted">Từ · {activePeriod.label}</p>
                  </div>
                  <p className="whitespace-nowrap text-lg font-extrabold">{activePeriod.days.length ? periodSummary(visibleDays, type) ?? 'Liên hệ rạp' : 'Liên hệ rạp'}</p>
                </div>
              </article>
            ))}
          </section>

          <section className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="px-4 pt-4 sm:px-5">
              <h2 className="text-sm font-bold">Giá vé theo ngày và loại ghế</h2>
              <p className="mt-1 text-xs text-muted">Đơn vị: VNĐ / ghế</p>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead className="bg-card text-muted">
                  <tr>
                    <th scope="col" className="rounded-l-lg px-4 py-3 font-medium sm:px-5">Loại vé</th>
                    <th scope="col" className="px-3 py-3 font-medium">Thứ 2 – Thứ 6</th>
                    <th scope="col" className="px-3 py-3 font-medium">Cuối tuần</th>
                    <th scope="col" className="rounded-r-lg px-3 py-3 font-medium">Ngày lễ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {Object.entries(SEAT_INFO).map(([type, seat]) => (
                    <tr key={type}>
                      <th scope="row" className="whitespace-nowrap px-4 py-4 font-semibold sm:px-5">{seat.name} · 2D</th>
                      <td className="whitespace-nowrap px-3 py-4 text-muted">{periodSummary(weekdayDays, type) ?? 'Liên hệ rạp'}</td>
                      <td className="whitespace-nowrap px-3 py-4 text-muted">{periodSummary(weekendDays, type) ?? 'Liên hệ rạp'}</td>
                      <td className="whitespace-nowrap px-3 py-4 text-muted">Liên hệ rạp</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line px-4 py-3 text-[11px] leading-5 text-muted sm:px-5">
              Giá ghế đôi và các phụ thu khác sẽ được cập nhật theo rạp và suất chiếu khi có cấu hình.
            </p>
          </section>
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-4 py-4 sm:px-5">
        <p className="text-xs font-medium">Chọn rạp và suất chiếu để xem giá ghế đang áp dụng.</p>
        <Link to="/lich-chieu" className="inline-flex min-h-10 items-center rounded-full bg-brand px-5 text-xs font-bold text-white transition hover:bg-brand-dark">Khám phá phim</Link>
      </div>
    </div>
  );
}
