import { useEffect, useMemo, useState, useRef } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { errorMessage } from '@/services/apiClient';
import { formatDate, formatTime, formatVnd } from '@/utils/format';
import { getStaffPosMovies, getStaffPosSeatMap, getStaffPosShowtimes, holdCounterSeats, checkoutCounter } from '../api/staffPosApi';
import { fetchStaffBookingPdfBlob, extractStaffErrorMessage } from '../api/staffBookingApi';
import { holdAndCheckout } from '../utils/counterPayment';
import SeatMap from '@/features/booking/components/SeatMap';
import StaffTopbar from '../components/StaffTopbar';
import StaffSidebar from '../components/StaffSidebar';
import StaffDatePicker from '../components/StaffDatePicker';
import StaffCounterPayment from '../components/StaffCounterPayment';

const todayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const STEPS = ['1. Chọn suất', '2. Chọn ghế', '3. Thanh toán', '4. Thành công'];

export default function StaffPosPage() {
  const [date, setDate] = useState(todayKey);
  const [query, setQuery] = useState('');
  const [checkout, setCheckout] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const seatRequest = useRef(0);
  const heldShowtime = useRef(null);
  const [movies, setMovies] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [activeShowtime, setActiveShowtime] = useState(null);
  const [seatMap, setSeatMap] = useState(null);
  const [selected, setSelected] = useState([]);
  const [heldIds, setHeldIds] = useState(new Set());
  const [step, setStep] = useState(1);
  const [completedBooking, setCompletedBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [seatLoading, setSeatLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    getStaffPosMovies()
      .then((list) => { if (alive) setMovies(list); })
      .catch((err) => alive && setError(errorMessage(err)))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!movies.length) return undefined;
    let alive = true;
    Promise.all(movies.filter((movie) => !movie.releaseDate || movie.releaseDate <= date)
      .map((movie) => getStaffPosShowtimes(movie.id, { date }).then((showtimes) => ({ movie, showtimes }))))
      .then((rows) => { if (alive) setSchedule(rows.filter((row) => row.showtimes.length)); })
      .catch((err) => alive && setError(errorMessage(err)))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [date, movies]);

  const filtered = useMemo(() => schedule.filter(({ movie }) => movie.title.toLowerCase().includes(query.trim().toLowerCase())), [schedule, query]);
  const selectedIds = useMemo(() => new Set(selected.map((seat) => seat.id)), [selected]);
  const loadSeats = async (id) => {
    const request = ++seatRequest.current;
    setSeatMap(null);
    setSelected([]);
    setHeldIds(new Set());
    setSeatLoading(true);
    setError('');
    try {
      const map = await getStaffPosSeatMap(id);
      if (request !== seatRequest.current) return;
      setSeatMap(map);
      try {
        if (heldShowtime.current !== id) return;
        const current = await checkoutCounter(id);
        if (request !== seatRequest.current) return;
        const ids = new Set(current.seats.map((seat) => seat.seatId));
        setHeldIds(ids);
        setSelected(map.rows.flatMap((row) => row.seats).filter((seat) => ids.has(seat.id)));
      } catch (err) {
        if (request === seatRequest.current && (!err.response || err.response.status >= 500)) setError(errorMessage(err));
      }
    } catch (err) {
      if (request === seatRequest.current) setError(errorMessage(err));
    } finally {
      if (request === seatRequest.current) setSeatLoading(false);
    }
  };
  const openSeats = (movie, showtime) => {
    setActiveShowtime({ movie, showtime });
    setStep(2);
    loadSeats(showtime.id);
  };
  const toggleSeat = (seat) => !lock.current && setSelected((current) => current.some((item) => item.id === seat.id)
    ? current.filter((item) => item.id !== seat.id)
    : current.length < (seatMap?.maxSeats ?? 8) ? [...current, seat] : current);
  const showtime = activeShowtime?.showtime;
  const movie = activeShowtime?.movie;
  const subtotal = selected.reduce((sum, seat) => sum + Number(seat.price || seatMap?.prices?.[seat.type] || 0), 0);
  const breadcrumbs = step === 1
    ? ['Điểm bán vé', 'Bán vé tại quầy']
    : ['Điểm bán vé', step === 2 ? 'Chọn ghế' : step === 3 ? 'Thanh toán tại quầy' : 'Thành công'];

  const continueCheckout = async () => {
    if (lock.current || !selected.length) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const summary = await holdAndCheckout({ hold: async (id, seats) => {
        const result = await holdCounterSeats(id, seats);
        heldShowtime.current = id;
        return result;
      }, checkout: checkoutCounter }, showtime.id, selected);
      setCheckout(summary);
      setHeldIds(new Set(summary.seats.map((seat) => seat.seatId)));
      setStep(3);
    } catch (err) {
      setError(err.message === "Danh sách ghế giữ đã thay đổi. Vui lòng chọn lại ghế." ? err.message : errorMessage(err));
      try { setSeatMap(await getStaffPosSeatMap(showtime.id)); } catch { /* preserve original error */ }
      setSelected([]);
      setHeldIds(new Set());
    } finally { lock.current = false; setBusy(false); }
  };
  const backToSeats = () => {
    setStep(2);
    loadSeats(showtime.id);
  };
  const printTicket = async () => {
    if (lock.current) return;
    lock.current = true;
    setError('');
    try {
      const blob = await fetchStaffBookingPdfBlob(completedBooking.bookingCode);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = completedBooking.bookingCode + '.pdf';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) { setError(await extractStaffErrorMessage(err)); }
    finally { lock.current = false; }
  };

  const startNewSale = () => {
    setDate(todayKey());
    setQuery('');
    setActiveShowtime(null);
    setSeatMap(null);
    setSelected([]);
    setCompletedBooking(null);
    setCheckout(null);
    setHeldIds(new Set());
    setError('');
    setStep(1);
  };

  return (
    <div className="flex min-h-screen bg-[#f5f6f8] font-sans text-[#202631]">
      <StaffSidebar activeKey="pos" />
      <main className="min-w-0 flex-1">
        <StaffTopbar breadcrumbs={breadcrumbs} />
        <div className="px-5 py-6 sm:px-8">
          <h1 className="text-2xl font-bold">{step === 1 ? 'Bán vé tại quầy' : step === 2 ? 'Chọn ghế' : step === 3 ? 'Thanh toán tại quầy' : 'Thanh toán thành công'}</h1>
          <p className="mt-2 text-xs text-[#667085]">{step === 1 ? 'Chọn phim và suất chiếu còn ghế trống.' : step === 2 ? `${movie?.title || ''} · ${showtime ? formatTime(showtime.startTime) : ''} · ${showtime?.room?.name || showtime?.roomName || ''}` : step === 3 ? 'Kiểm tra thông tin vé và xác nhận số tiền thực nhận.' : 'Giao dịch tại quầy đã được xác nhận thành công.'}</p>
          <div className="mt-5 grid max-w-[790px] grid-cols-2 gap-2 sm:grid-cols-4">
            {STEPS.map((label, index) => <div key={label} className={`rounded-lg px-4 py-2.5 text-xs font-semibold ${index === step - 1 ? 'bg-rose-50 text-red-600' : 'bg-white text-[#667085]'}`}>{label}</div>)}
          </div>

          {step === 1 && <>
            <section className="mt-4 grid gap-3 rounded-xl border border-[#e4e7ec] bg-white p-3 sm:grid-cols-[150px_1fr_150px] sm:items-end">
              <label className="text-[11px] font-semibold text-[#667085]">Ngày chiếu<StaffDatePicker value={date} onChange={(nextDate) => { setLoading(true); setError(''); setDate(nextDate); }} /></label>
              <label className="text-[11px] font-semibold text-[#667085]">Tìm kiếm phim<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nhập tên phim cần bán..." className="mt-1.5 w-full rounded-lg border border-[#e4e7ec] px-2.5 py-2 text-xs font-normal text-[#202631] placeholder:text-[#98a2b3]" /></label>
              <label className="text-[11px] font-semibold text-[#667085]">Định dạng<select className="mt-1.5 w-full rounded-lg border border-[#e4e7ec] bg-white px-2.5 py-2 text-xs text-[#202631]"><option>Tất cả định dạng</option><option>2D</option><option>3D</option></select></label>
            </section>
            <div className="mt-3 grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_238px]">
              <section className="space-y-2.5">
                {error && <p role="alert" className="rounded-lg border border-red-200 bg-white p-3 text-xs text-red-600">{error}</p>}
                {loading ? <div className="rounded-xl bg-white p-6 text-sm text-[#667085]">Đang tải lịch chiếu...</div> : filtered.length ? filtered.map(({ movie: item, showtimes }) => <article key={item.id} className="rounded-xl border border-[#e4e7ec] bg-white p-3.5 sm:p-4"><div className="flex gap-3"><span className="grid h-5 min-w-[55px] place-items-center rounded-lg bg-slate-800 px-2 text-[11px] font-bold text-white">{item.title.slice(0, 3).toUpperCase()}</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-semibold">{item.title}</h2><span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">{item.ageRating || 'P'}</span></div><p className="mt-1.5 text-[11px] text-[#667085]">{item.duration ? `${item.duration} phút · ` : ''}2D {item.language ? `· ${item.language}` : ''}</p><div className="mt-2 flex flex-wrap gap-1.5">{showtimes.map((slot) => <button key={slot.id} disabled={!slot.availableSeats} onClick={() => openSeats(item, slot)} className={`min-w-[78px] rounded-lg border px-2.5 py-1.5 text-center text-[11px] font-semibold transition ${!slot.availableSeats ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400' : 'border-[#e4e7ec] bg-[#f5f6f8] hover:border-red-300'}`}>{formatTime(slot.startTime)} • {slot.room?.name || slot.roomName || 'Phòng'}<span className="mt-0.5 block text-[10px] font-normal text-[#667085]">{slot.availableSeats} ghế</span></button>)}</div></div></div></article>) : <div className="rounded-xl border border-[#e4e7ec] bg-white p-6 text-center text-sm text-[#667085]">Không tìm thấy suất chiếu còn ghế cho ngày này.</div>}
              </section>
              <aside className="rounded-xl border border-[#e4e7ec] bg-white p-4"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Đơn bán tại quầy</h2><span className="rounded bg-slate-100 px-2 py-1 text-[9px] text-[#667085]">Quầy 01</span></div><hr className="my-3 border-[#e4e7ec]" /><div className="rounded-lg bg-[#f5f6f8] p-2.5 text-[11px] text-[#667085]">Chọn phim và suất chiếu để bắt đầu đơn vé.</div><p className="mt-3 flex justify-between text-[11px] text-[#667085]"><span>Trạng thái phòng</span><b className="text-[#98a2b3]">Chưa chọn suất</b></p><p className="mt-2 flex justify-between text-[11px] text-[#667085]"><span>Giá vé từ</span><b className="text-[#202631]">—</b></p><button disabled className="mt-4 w-full rounded-lg bg-red-600 px-3 py-2.5 text-xs font-semibold text-white opacity-50">Tiếp tục chọn ghế</button></aside>
            </div>
          </>}

          {step === 2 && <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
            <section className="rounded-xl border border-[#e4e7ec] bg-white p-4 sm:p-6">
              <button type="button" disabled={busy} onClick={() => { seatRequest.current += 1; setStep(1); }} className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-[#667085] hover:text-[#202631]"><ArrowLeft size={14} /> Quay lại chọn suất chiếu</button>
              <h2 className="text-base font-semibold">Sơ đồ ghế · {movie?.title}</h2>
              <p className="mt-1 text-xs text-[#667085]">{showtime && formatTime(showtime.startTime)} · {showtime?.room?.name || showtime?.roomName || 'Phòng chiếu'} · Chọn tối đa {seatMap?.maxSeats ?? 8} ghế</p>
              {error && <p role="alert" className="p-3 text-sm text-red-600">{error}</p>}
              {seatLoading ? <div className="p-10 text-center text-sm text-[#667085]">Đang tải sơ đồ ghế...</div> : seatMap && <div className="mt-5"><SeatMap rows={seatMap.rows} isTaken={(seat) => seat.status === 'TAKEN' && !heldIds.has(seat.id)} selectedIds={selectedIds} onToggle={toggleSeat} /><div className="mt-4 flex flex-wrap justify-center gap-5 rounded-lg bg-[#f5f6f8] p-3 text-[11px] text-[#667085]"><span>Ghế trống</span><span className="text-red-600">Đang chọn</span><span className="text-slate-500">Đã bán</span></div><div className="mt-4 flex justify-end"><button type="button" disabled={!selected.length || busy} onClick={continueCheckout} className="rounded-[10px] bg-[#ea384d] px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Tiếp tục thanh toán</button></div></div>}
            </section>
            <aside className="rounded-xl border border-[#e4e7ec] bg-white p-4"><h2 className="text-sm font-semibold">Đơn bán tại quầy</h2><div className="mt-3 rounded-lg bg-[#f5f6f8] p-3"><p className="text-xs font-semibold">{movie?.title}</p><p className="mt-1 text-[11px] text-[#667085]">{formatDate(new Date(`${date}T12:00:00`))} · {showtime && formatTime(showtime.startTime)} · {showtime?.room?.name || showtime?.roomName || 'Phòng chiếu'}</p></div><div className="mt-3 space-y-2 text-xs"><p className="flex justify-between gap-2"><span className="text-[#667085]">Ghế đã chọn</span><b className="text-right text-[#ea384d]">{selected.length ? selected.map((seat) => seat.label).join(', ') : 'Chưa chọn'}</b></p><p className="flex justify-between"><span className="text-[#667085]">Số lượng</span><b>{selected.length} vé</b></p><p className="flex justify-between"><span className="text-[#667085]">Tạm tính</span><b>{formatVnd(subtotal)}</b></p></div></aside>
          </div>}

          {step === 3 && <StaffCounterPayment movie={movie} showtime={showtime} date={date} seats={selected} checkout={checkout} onBack={backToSeats} onComplete={(booking) => { heldShowtime.current = null; setCompletedBooking(booking); setStep(4); }} />}

          {step === 4 && <>
            {error && <p role="alert" className="text-red-600">{error}</p>}
            <section className="mt-4 rounded-xl border border-[#e4e7ec] bg-white px-5 py-6 text-center sm:px-8 sm:py-7">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 size={28} /></div>
              <h2 className="mt-3 text-lg font-bold text-emerald-600">Thanh toán thành công</h2>
              <p className="mt-1 text-sm text-[#667085]">Giao dịch đã hoàn tất. Bạn có thể in vé cho khách hoặc tạo giao dịch mới.</p>
              <p className="mt-2 text-2xl font-bold">{formatVnd(completedBooking?.amountDue ?? completedBooking?.totalAmount ?? 0)}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2"><button type="button" disabled={!completedBooking?.bookingCode} onClick={printTicket} className="rounded-lg bg-[#ea384d] px-7 py-2.5 text-sm font-semibold text-white hover:bg-red-600">Tải vé PDF</button><button type="button" onClick={startNewSale} className="rounded-lg bg-[#eef0f3] px-6 py-2.5 text-sm font-semibold text-[#202631] hover:bg-slate-200">Tạo giao dịch mới</button></div>
            </section>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <section className="rounded-xl border border-[#e4e7ec] bg-white p-4"><h2 className="text-xs font-bold">Thông tin vé đã xuất</h2><hr className="my-2.5 border-[#e4e7ec]" /><div className="space-y-2.5 text-[11px]"><p className="flex justify-between gap-3"><span className="text-[#667085]">Mã vé / Mã đơn</span><b className="text-[#ea384d]">{completedBooking?.bookingCode}</b></p><p className="flex justify-between gap-3"><span className="text-[#667085]">Tên phim</span><b className="text-right">{movie?.title}</b></p><p className="flex justify-between gap-3"><span className="text-[#667085]">Suất chiếu</span><b className="text-right">{showtime ? `${formatDate(new Date(date + 'T12:00:00'))} · ${formatTime(showtime.startTime)} · ${showtime.room?.name || showtime.roomName || ''}` : '—'}</b></p><p className="flex justify-between gap-3"><span className="text-[#667085]">Ghế đã chọn</span><b className="text-right">{selected.map((seat) => seat.label).join(', ')} ({selected.length} vé)</b></p></div></section>
              <section className="rounded-xl border border-[#e4e7ec] bg-white p-4"><h2 className="text-xs font-bold">Chi tiết thanh toán {completedBooking?.paymentMethod === 'TRANSFER' ? 'chuyển khoản' : 'tiền mặt'}</h2><hr className="my-2.5 border-[#e4e7ec]" /><div className="space-y-2.5 text-[11px]"><p className="flex justify-between gap-3"><span className="text-[#667085]">Phương thức</span><b>{completedBooking?.paymentMethod === 'TRANSFER' ? 'Chuyển khoản VietQR' : 'Tiền mặt tại quầy'}</b></p><p className="flex justify-between gap-3"><span className="text-[#667085]">Số tiền thanh toán</span><b>{formatVnd(completedBooking?.amountDue ?? completedBooking?.totalAmount ?? 0)}</b></p>{completedBooking?.paymentMethod !== 'TRANSFER' && <><p className="flex justify-between gap-3"><span className="text-[#667085]">Tiền khách đưa</span><b>{formatVnd(completedBooking?.amountPaid || 0)}</b></p><p className="flex justify-between gap-3"><span className="text-[#667085]">Tiền thối lại</span><b className="text-emerald-600">{formatVnd(completedBooking?.changeAmount || 0)}</b></p></>}</div></section>
            </div>
          </>}
        </div>
      </main>
    </div>
  );
}
