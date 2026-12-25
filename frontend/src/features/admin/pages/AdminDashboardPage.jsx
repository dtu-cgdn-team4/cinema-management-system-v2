import { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, Clapperboard, CircleDollarSign, RefreshCw, Ticket, TrendingUp, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import AdminLayout from '@/layouts/AdminLayout';
import { fetchMovieStatistics } from '../api/adminMovieApi';
import { fetchStaffBookings } from '@/features/staff/api/staffBookingApi';
import { getShowingMovies, getShowtimes } from '@/features/booking/api/showtimeApi';
import { formatVnd, toDateKey } from '@/utils/format';

const numberFormat = new Intl.NumberFormat('vi-VN');
const today = () => toDateKey(new Date());
const safeNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
const formatAmount = (value) => formatVnd(safeNumber(value));

async function loadTodayShowtimes(date) {
  const movies = await getShowingMovies();
  const results = await Promise.allSettled(
    movies.map(async (movie) => {
      const showtimes = await getShowtimes(movie.id, { date });
      return showtimes.map((showtime) => ({ ...showtime, movieTitle: movie.title, posterUrl: movie.posterUrl }));
    }),
  );
  return results.flatMap((result) => result.status === 'fulfilled' ? result.value : [])
    .sort((left, right) => String(left.startTime).localeCompare(String(right.startTime)));
}

async function loadAllBookingsForDate(dateFilter) {
  const options = { isAdmin: true, size: 100, ...dateFilter };
  const firstPage = await fetchStaffBookings({ ...options, page: 0 });
  const pageCount = firstPage?.bookings?.totalPages ?? 0;
  if (pageCount <= 1) return firstPage?.bookings?.content ?? [];

  const remainingPages = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) =>
      fetchStaffBookings({ ...options, page: index + 1 })),
  );
  return [firstPage, ...remainingPages].flatMap((page) => page?.bookings?.content ?? []);
}

function MetricCard({ title, value, detail, icon: Icon, tone, selected, onClick }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className={`block w-full rounded-[14px] border p-5 text-left shadow-[0_2px_8px_-5px_#10182824] transition hover:-translate-y-0.5 hover:shadow-md ${selected ? 'border-[#dc2626] bg-gradient-to-b from-[#ef240d] to-[#c90000] text-white shadow-[0_7px_16px_#dc262640]' : 'border-[#eaecf0] bg-white'}`}>
      <div className="flex items-center justify-between"><p className={`text-xs font-medium ${selected ? 'text-white/90' : 'text-[#667085]'}`}>{title}</p><span className={`grid h-9 w-9 place-items-center rounded-xl ${selected ? 'bg-white/20 text-white' : tone}`}><Icon className="h-[17px] w-[17px]" /></span></div>
      <p className={`mt-3 text-[26px] font-bold tracking-tight ${selected ? 'text-white' : 'text-[#171b26]'}`}>{value}</p>
      <p className={`mt-1 text-[11px] ${selected ? 'text-white/75' : 'text-[#98a2b3]'}`}>{detail}</p>
    </button>
  );
}

export default function AdminDashboardPage() {
  const [report, setReport] = useState(null);
  const [bookingCounts, setBookingCounts] = useState(null);
  const [recentBookings, setRecentBookings] = useState([]);
  const [paidTodayBookings, setPaidTodayBookings] = useState([]);
  const [todayBookings, setTodayBookings] = useState([]);
  const [todayShowtimes, setTodayShowtimes] = useState([]);
  const [selectedMetric, setSelectedMetric] = useState('revenue');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const date = useMemo(() => today(), [refreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    Promise.allSettled([
      fetchMovieStatistics({ timeType: 'NGAY', fromDate: date, toDate: date }, { signal: controller.signal }),
      fetchStaffBookings({ isAdmin: true, page: 0, size: 100 }),
      loadAllBookingsForDate({ paidDate: date }),
      loadAllBookingsForDate({ showtimeDate: date }),
      loadTodayShowtimes(date),
    ]).then(([reportResult, bookingResult, paidBookingsResult, todayBookingsResult, showtimeResult]) => {
      if (controller.signal.aborted) return;
      if (reportResult.status === 'fulfilled') setReport(reportResult.value);
      else setError('Không tải được báo cáo hôm nay. Vui lòng thử lại.');
      if (bookingResult.status === 'fulfilled') {
        setBookingCounts(bookingResult.value?.counts ?? null);
        setRecentBookings(bookingResult.value?.bookings?.content ?? []);
      }
      if (paidBookingsResult.status === 'fulfilled') setPaidTodayBookings(paidBookingsResult.value);
      if (todayBookingsResult.status === 'fulfilled') setTodayBookings(todayBookingsResult.value);
      if (showtimeResult.status === 'fulfilled') setTodayShowtimes(showtimeResult.value);
      if ([bookingResult, paidBookingsResult, todayBookingsResult].some((result) => result.status === 'rejected')) {
        setError('Không tải được đầy đủ dữ liệu đơn vé hôm nay. Vui lòng thử lại.');
      }
      setLoading(false);
    });
    return () => controller.abort();
  }, [date, refreshKey]);

  const summary = report?.summary;
  const performances = report?.moviePerformances ?? [];
  const totalShowtimes = todayShowtimes.length;
  const pendingTickets = safeNumber(bookingCounts?.pending);
  const greetingDate = new Date(`${date}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  const skeletonValue = loading ? '—' : null;

  return (
    <AdminLayout activeNavKey="dashboard" breadcrumbs={[{ label: 'Tổng quan' }]}>
      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1440px]">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#171b26]">Tổng quan</h1>
              <p className="mt-1 text-xs capitalize text-[#667085]">Tình hình rạp hôm nay · {greetingDate}</p>
            </div>
            <Link to="/admin/reports/movies" className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#eaecf0] bg-white px-3.5 text-xs font-semibold text-[#202631] hover:bg-slate-50"><TrendingUp className="h-4 w-4" />Xem thống kê</Link>
          </div>

          {error && <div role="alert" className="mb-5 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><span>{error}</span><button type="button" onClick={() => setRefreshKey((key) => key + 1)} className="inline-flex items-center gap-1.5 font-semibold"><RefreshCw className="h-3.5 w-3.5" />Tải lại</button></div>}

          <section aria-label="Chỉ số hôm nay" className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard title="Doanh thu hôm nay" value={skeletonValue ?? formatAmount(summary?.netRevenue)} detail="Doanh thu vé đã thanh toán" icon={CircleDollarSign} tone="bg-rose-50 text-rose-600" selected={selectedMetric === 'revenue'} onClick={() => setSelectedMetric('revenue')} />
            <MetricCard title="Vé bán hôm nay" value={skeletonValue ?? numberFormat.format(safeNumber(summary?.totalTickets))} detail="Vé thanh toán thành công" icon={Ticket} tone="bg-blue-50 text-blue-600" selected={selectedMetric === 'tickets'} onClick={() => setSelectedMetric('tickets')} />
            <MetricCard title="Suất chiếu hôm nay" value={skeletonValue ?? numberFormat.format(totalShowtimes)} detail="Suất chiếu sắp diễn ra trên toàn hệ thống" icon={Activity} tone="bg-emerald-50 text-emerald-600" selected={selectedMetric === 'showtimes'} onClick={() => setSelectedMetric('showtimes')} />
            <MetricCard title="Đơn vé hôm nay" value={skeletonValue ?? numberFormat.format(safeNumber(bookingCounts?.today))} detail={`${numberFormat.format(pendingTickets)} đơn đang chờ nhận vé`} icon={Users} tone="bg-amber-50 text-amber-600" selected={selectedMetric === 'bookings'} onClick={() => setSelectedMetric('bookings')} />
          </section>

          <section>
            <article className="overflow-hidden rounded-[14px] border border-[#eaecf0] bg-white shadow-[0_2px_8px_-5px_#10182824]">
              <header className="flex items-center justify-between gap-4 border-b border-[#edf0f3] px-5 py-4">
                <div><h2 className="text-[15px] font-semibold text-[#171b26]">{selectedMetric === 'tickets' ? 'Vé bán hôm nay' : selectedMetric === 'bookings' ? 'Đơn đặt vé hôm nay' : selectedMetric === 'showtimes' ? 'Lịch chiếu hôm nay' : 'Hiệu suất phim hôm nay'}</h2><p className="mt-1 text-[11px] text-[#667085]">{selectedMetric === 'tickets' ? `${numberFormat.format(safeNumber(summary?.totalTickets))} vé đã thanh toán · ${paidTodayBookings.length} đơn trong danh sách` : selectedMetric === 'bookings' ? `${numberFormat.format(safeNumber(bookingCounts?.today))} đơn của suất chiếu hôm nay` : selectedMetric === 'showtimes' ? `${numberFormat.format(totalShowtimes)} suất chiếu sắp diễn ra trên toàn hệ thống` : 'Số vé và tỷ lệ lấp đầy theo dữ liệu báo cáo'}</p></div>
                <Link to={selectedMetric === 'tickets' || selectedMetric === 'bookings' ? '/admin/bookings' : '/admin/reports/movies'} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#dc2626] hover:underline">{selectedMetric === 'tickets' || selectedMetric === 'bookings' ? 'Xem danh sách vé' : 'Xem báo cáo'}<ArrowRight className="h-3.5 w-3.5" /></Link>
              </header>
              {!loading && selectedMetric === 'revenue' && safeNumber(summary?.netRevenue) === 0 ? (
                <div className="px-5 py-12 text-center"><p className="text-sm font-medium text-[#475467]">Hôm nay chưa ghi nhận doanh thu</p><p className="mt-1 text-xs text-[#98a2b3]">Doanh thu sẽ hiển thị tại đây sau khi có vé thanh toán thành công.</p></div>
              ) : selectedMetric === 'tickets' ? (
                <>
                  <div className="hidden grid-cols-[90px_minmax(0,1fr)_90px_100px_140px] gap-3 bg-[#f9fafb] px-5 py-2.5 text-[10px] font-medium text-[#667085] sm:grid"><span>GIỜ THANH TOÁN</span><span>PHIM</span><span>SỐ VÉ</span><span>TỔNG TIỀN</span><span>TRẠNG THÁI</span></div>
                  {loading ? <div className="space-y-4 p-5">{[0, 1, 2].map((item) => <div key={item} className="h-10 animate-pulse rounded-lg bg-slate-100" />)}</div> : paidTodayBookings.length ? <div className="divide-y divide-[#edf0f3]">{paidTodayBookings.map((booking) => <div key={booking.bookingCode} className="grid gap-2 px-5 py-3.5 sm:grid-cols-[90px_minmax(0,1fr)_90px_100px_140px] sm:items-center sm:gap-3"><span className="text-xs font-semibold text-[#344054]">{new Date(booking.paidAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })}</span><div className="min-w-0"><p className="truncate text-xs font-semibold text-[#202631]">{booking.movie?.title ?? 'Phim'}</p><p className="mt-0.5 text-[10px] text-[#98a2b3]">{booking.bookingCode}</p></div><span className="text-xs text-[#667085]">{numberFormat.format(safeNumber(booking.seats?.length))} vé</span><span className="text-xs font-medium text-[#344054]">{formatAmount(booking.totalAmount)}</span><span className="w-fit rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">Đã thanh toán</span></div>)}</div> : <div className="px-5 py-12 text-center"><p className="text-sm font-medium text-[#475467]">Hôm nay chưa có vé được bán</p><p className="mt-1 text-xs text-[#98a2b3]">Các đơn thanh toán trong hôm nay sẽ hiển thị tại đây.</p></div>}
                </>
              ) : selectedMetric === 'showtimes' ? (
                <>
                  <div className="hidden grid-cols-[75px_minmax(0,1fr)_minmax(110px,0.8fr)_130px_120px_100px] gap-3 bg-[#f9fafb] px-5 py-2.5 text-[10px] font-medium text-[#667085] lg:grid"><span>GIỜ</span><span>PHIM</span><span>RẠP</span><span>PHÒNG</span><span>LẤP ĐẦY</span><span>TRẠNG THÁI</span></div>
                  {loading ? <div className="space-y-4 p-5">{[0, 1, 2].map((item) => <div key={item} className="h-10 animate-pulse rounded-lg bg-slate-100" />)}</div> : todayShowtimes.length ? <div className="divide-y divide-[#edf0f3]">{todayShowtimes.map((showtime) => {
                    const totalSeats = safeNumber(showtime.room?.totalSeats);
                    const occupancy = totalSeats ? Math.round(((totalSeats - safeNumber(showtime.availableSeats)) / totalSeats) * 100) : 0;
                    return (
                      <div key={showtime.id} className="grid gap-2 px-5 py-3.5 lg:grid-cols-[75px_minmax(0,1fr)_minmax(110px,0.8fr)_130px_120px_100px] lg:items-center lg:gap-3">
                        <span className="text-xs font-semibold text-[#344054]">{new Date(showtime.startTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
                        <div className="flex min-w-0 items-center gap-3">{showtime.posterUrl && <img src={showtime.posterUrl} alt="" className="h-9 w-7 shrink-0 rounded object-cover" />}<span className="truncate text-xs font-semibold text-[#202631]">{showtime.movieTitle ?? 'Phim'}</span></div>
                        <span className="truncate text-[11px] text-[#667085]">{showtime.cinemaName ?? 'Rạp'}</span>
                        <span className="text-[11px] text-[#667085]">{showtime.room?.name ?? 'Phòng'}</span>
                        <div className="flex max-w-40 items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, Math.max(0, occupancy))}%` }} /></div><span className="w-8 text-right text-[10px] text-[#667085]">{numberFormat.format(occupancy)}%</span></div>
                        <span className="w-fit rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">Sắp chiếu</span>
                      </div>
                    );
                  })}</div> : <div className="px-5 py-12 text-center"><p className="text-sm font-medium text-[#475467]">Hôm nay không có suất chiếu sắp tới</p><p className="mt-1 text-xs text-[#98a2b3]">Lịch chiếu hôm nay sẽ xuất hiện tại đây.</p></div>}
                </>
              ) : selectedMetric === 'bookings' ? (
                <>
                  <div className="hidden grid-cols-[minmax(140px,1.1fr)_minmax(0,1.4fr)_70px_110px_120px] gap-3 bg-[#f9fafb] px-5 py-2.5 text-[10px] font-medium text-[#667085] sm:grid"><span>MÃ ĐẶT VÉ</span><span>PHIM · PHÒNG</span><span>SỐ VÉ</span><span>TỔNG TIỀN</span><span>TRẠNG THÁI</span></div>
                  {loading ? <div className="space-y-4 p-5">{[0, 1, 2].map((item) => <div key={item} className="h-10 animate-pulse rounded-lg bg-slate-100" />)}</div> : todayBookings.length ? <div className="divide-y divide-[#edf0f3]">{todayBookings.map((booking) => <div key={booking.bookingCode} className="grid gap-2 px-5 py-3.5 text-xs sm:grid-cols-[minmax(140px,1.1fr)_minmax(0,1.4fr)_70px_110px_120px] sm:items-center"><span className="font-semibold text-[#344054]">{booking.bookingCode}</span><span className="truncate text-[#667085]">{booking.movie?.title ?? 'Phim'} · {booking.showtime?.roomName ?? 'Phòng chiếu'}</span><span className="text-[#667085]">{numberFormat.format(safeNumber(booking.seats?.length))} vé</span><span className="font-medium text-[#344054]">{formatAmount(booking.totalAmount)}</span><span className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-semibold ${booking.pickupStatus === 'COLLECTED' ? 'bg-emerald-50 text-emerald-700' : booking.pickupStatus === 'PENDING' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{booking.pickupStatus === 'COLLECTED' ? 'Đã nhận vé' : booking.pickupStatus === 'PENDING' ? 'Chờ nhận vé' : 'Quá hạn'}</span></div>)}</div> : <div className="px-5 py-12 text-center"><p className="text-sm font-medium text-[#475467]">Hôm nay chưa có đơn vé</p><p className="mt-1 text-xs text-[#98a2b3]">Đơn của các suất chiếu hôm nay sẽ hiện tại đây.</p></div>}
                </>
              ) : (
                <>
              <div className="hidden grid-cols-[minmax(0,1fr)_100px_145px_90px] gap-3 bg-[#f9fafb] px-5 py-2.5 text-[10px] font-medium text-[#667085] sm:grid"><span>PHIM</span><span>SUẤT CHIẾU</span><span>TỶ LỆ LẤP ĐẦY</span><span className="text-right">VÉ BÁN</span></div>
              {loading ? <div className="space-y-4 p-5">{[0, 1, 2, 3].map((item) => <div key={item} className="h-10 animate-pulse rounded-lg bg-slate-100" />)}</div> : performances.length ? <div className="divide-y divide-[#edf0f3]">{performances.slice(0, 6).map((movie) => <div key={movie.movieId ?? movie.movieTitle} className="grid gap-2 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_100px_145px_90px] sm:items-center sm:gap-3">
                <div className="flex min-w-0 items-center gap-3"><div className="grid h-9 w-7 shrink-0 place-items-center overflow-hidden rounded bg-slate-100">{movie.posterUrl ? <img src={movie.posterUrl} alt="" className="h-full w-full object-cover" /> : <Clapperboard className="h-4 w-4 text-slate-400" />}</div><span className="truncate text-xs font-semibold text-[#202631]">{movie.movieTitle}</span></div>
                <span className="text-[11px] text-[#667085]">{numberFormat.format(safeNumber(movie.showtimeCount))} suất</span>
                <div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${safeNumber(movie.occupancyRate) > 75 ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, Math.max(0, safeNumber(movie.occupancyRate)))}%` }} /></div><span className="w-9 text-right text-[10px] text-[#667085]">{numberFormat.format(safeNumber(movie.occupancyRate))}%</span></div>
                <span className="text-right text-xs font-semibold text-[#202631]">{numberFormat.format(safeNumber(movie.ticketsSold))}</span>
              </div>)}</div> : <div className="px-5 py-12 text-center"><p className="text-sm font-medium text-[#475467]">Chưa có dữ liệu phim hôm nay</p><p className="mt-1 text-xs text-[#98a2b3]">Dữ liệu sẽ xuất hiện khi có lịch chiếu hoặc giao dịch.</p></div>}
                </>
              )}
            </article>

          </section>

          <section className="mt-4 grid items-stretch gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.9fr)]">
          <article className="overflow-hidden rounded-[14px] border border-[#eaecf0] bg-white shadow-[0_2px_8px_-5px_#10182824]">
            <header className="flex items-center justify-between gap-3 border-b border-[#edf0f3] px-5 py-4"><div><h2 className="text-[15px] font-semibold text-[#171b26]">Đặt vé mới nhất</h2><p className="mt-1 text-[11px] text-[#667085]">Các đơn gần đây trên toàn hệ thống</p></div><Link to="/admin/bookings" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#dc2626] hover:underline">Xem tất cả<ArrowRight className="h-3.5 w-3.5" /></Link></header>
            {loading ? <div className="space-y-3 p-5">{[0, 1, 2].map((item) => <div key={item} className="h-10 animate-pulse rounded-lg bg-slate-100" />)}</div> : recentBookings.length ? <div className="divide-y divide-[#edf0f3]">{recentBookings.slice(0, 6).map((booking) => <Link key={booking.bookingCode} to="/admin/bookings" className="grid gap-2 px-5 py-3 text-xs hover:bg-slate-50 sm:grid-cols-[minmax(140px,1.1fr)_minmax(0,1.4fr)_70px_110px_120px] sm:items-center"><span className="font-semibold text-[#344054]">{booking.bookingCode}</span><span className="truncate text-[#667085]">{booking.movie?.title ?? 'Phim'} · {booking.showtime?.roomName ?? 'Phòng chiếu'}</span><span className="text-[#667085]">{numberFormat.format(safeNumber(booking.seats?.length))} vé</span><span className="font-medium text-[#344054]">{formatAmount(booking.totalAmount)}</span><span className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-semibold ${booking.pickupStatus === 'COLLECTED' ? 'bg-emerald-50 text-emerald-700' : booking.pickupStatus === 'PENDING' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{booking.pickupStatus === 'COLLECTED' ? 'Đã nhận vé' : booking.pickupStatus === 'PENDING' ? 'Chờ nhận vé' : 'Quá hạn'}</span></Link>)}</div> : <div className="px-5 py-9 text-center text-xs text-[#98a2b3]">Chưa có đơn đặt vé gần đây.</div>}
          </article>
          <article className="rounded-[14px] border border-[#eaecf0] bg-white p-5 shadow-[0_2px_8px_-5px_#10182824]"><h2 className="text-[15px] font-semibold text-[#171b26]">Lối tắt</h2><p className="mt-1 text-[11px] text-[#667085]">Các trang quản trị thường dùng</p><div className="mt-4 grid gap-2"><Link to="/admin/movies/new" className="flex items-center gap-3 rounded-xl border border-[#eaecf0] p-3 text-xs font-semibold text-[#344054] hover:bg-rose-50"><span className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-600"><Clapperboard className="h-4 w-4" /></span>Thêm phim mới<ArrowRight className="ml-auto h-4 w-4 text-slate-400" /></Link><Link to="/admin/reports/movies" className="flex items-center gap-3 rounded-xl border border-[#eaecf0] p-3 text-xs font-semibold text-[#344054] hover:bg-rose-50"><span className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-600"><TrendingUp className="h-4 w-4" /></span>Xem báo cáo thống kê<ArrowRight className="ml-auto h-4 w-4 text-slate-400" /></Link></div></article>
          </section>
        </div>
      </main>
    </AdminLayout>
  );
}
