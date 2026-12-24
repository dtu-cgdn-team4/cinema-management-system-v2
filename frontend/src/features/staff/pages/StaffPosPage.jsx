import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { errorMessage } from '@/services/apiClient';
import { formatDate, formatTime, formatVnd } from '@/utils/format';
import { getStaffPosMovies, getStaffPosSeatMap, getStaffPosShowtimes, holdCounterSeats, checkoutCounter } from '../api/staffPosApi';
import {
  extractStaffErrorInfo,
  extractStaffErrorMessage,
  fetchStaffBookingPdfBlob,
  reprintStaffBookingPdfBlob,
} from '../api/staffBookingApi';
import { holdAndCheckout } from '../utils/counterPayment';
import SeatMap from '@/features/booking/components/SeatMap';
import ReprintReasonModal from '../components/ReprintReasonModal';
import StaffTopbar from '../components/StaffTopbar';
import StaffSidebar, { StaffMobileSidebar } from '../components/StaffSidebar';
import StaffDatePicker from '../components/StaffDatePicker';
import StaffCounterPayment from '../components/StaffCounterPayment';

const todayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const STEPS = ['1. Chọn suất', '2. Chọn ghế', '3. Thanh toán', '4. In vé'];

const AGE_BADGE_STYLES = {
  P: 'bg-[#ecfdf3] text-[#13834a]',
  K: 'bg-[#ecfdf3] text-[#13834a]',
  T13: 'bg-[#fffbeb] text-[#b45309]',
  T16: 'bg-[#fff1f2] text-[#ea384d]',
  T18: 'bg-[#fff1f2] text-[#ea384d]',
};

const DEFAULT_PAYMENT_HEADER = {
  title: 'Thanh toán tại quầy',
  subtitle: 'Kiểm tra thông tin vé, chọn phương thức và xác nhận thu tiền.',
  breadcrumb: 'Thanh toán tại quầy',
};

const formatSeatList = (seats) =>
  seats.map((seat) => (seat.type === 'VIP' ? `${seat.label} (VIP)` : seat.label)).join(', ');

const downloadPdfBlob = (blob, bookingCode) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${bookingCode}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

export default function StaffPosPage() {
  const [date, setDate] = useState(todayKey);
  const [query, setQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState('');
  const [checkout, setCheckout] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const seatRequest = useRef(0);
  const heldShowtime = useRef(null);
  const searchInputRef = useRef(null);
  const [notice, setNotice] = useState('');
  const [movies, setMovies] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [activeShowtime, setActiveShowtime] = useState(null);
  const [seatMap, setSeatMap] = useState(null);
  const [selected, setSelected] = useState([]);
  const [heldIds, setHeldIds] = useState(new Set());
  const [step, setStep] = useState(1);
  const [completedBooking, setCompletedBooking] = useState(null);
  const [printCount, setPrintCount] = useState(0);
  const [reprintTarget, setReprintTarget] = useState(null);
  const [isReprinting, setIsReprinting] = useState(false);
  const [reprintError, setReprintError] = useState('');
  const [paymentHeader, setPaymentHeader] = useState(DEFAULT_PAYMENT_HEADER);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [seatLoading, setSeatLoading] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    getStaffPosMovies()
      .then((list) => {
        if (!alive) return;
        setMovies(list);
        if (!list.length) setLoading(false);
      })
      .catch((err) => {
        if (!alive) return;
        setError(errorMessage(err));
        setLoading(false);
      });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!movies.length) return undefined;
    let alive = true;
    Promise.allSettled(
      movies
        .filter((movie) => !movie.releaseDate || movie.releaseDate <= date)
        .map((movie) => getStaffPosShowtimes(movie.id, { date }).then((showtimes) => ({ movie, showtimes }))),
    ).then((results) => {
      if (!alive) return;
      const fulfilledRows = [];
      let firstError = null;
      results.forEach((res) => {
        if (res.status === 'fulfilled') {
          if (res.value.showtimes.length) fulfilledRows.push(res.value);
        } else if (!firstError) {
          firstError = res.reason;
        }
      });
      setSchedule(fulfilledRows);
      if (firstError) {
        setError(
          fulfilledRows.length
            ? 'Một số phim chưa tải được suất chiếu. Vui lòng thử lại nếu cần.'
            : errorMessage(firstError),
        );
      }
      setLoading(false);
    });
    return () => { alive = false; };
  }, [date, movies, refreshTick]);

  const availableFormats = useMemo(() => {
    const formats = new Set();
    schedule.forEach(({ movie, showtimes }) => {
      if (movie?.format) formats.add(movie.format);
      showtimes.forEach((slot) => { if (slot?.format) formats.add(slot.format); });
    });
    return [...formats];
  }, [schedule]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return schedule
      .filter(({ movie }) => movie.title.toLowerCase().includes(keyword))
      .map(({ movie, showtimes }) => {
        if (!formatFilter) return { movie, showtimes };
        const matchingShowtimes = movie.format === formatFilter
          ? showtimes
          : showtimes.filter((slot) => slot.format === formatFilter);
        return { movie, showtimes: matchingShowtimes };
      })
      .filter(({ showtimes }) => showtimes.length > 0);
  }, [schedule, query, formatFilter]);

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
  const roomName = showtime?.room?.name || showtime?.roomName || 'Phòng chiếu';
  const subtotal = selected.reduce((sum, seat) => sum + Number(seat.price || seatMap?.prices?.[seat.type] || 0), 0);

  const handleHeaderChange = useCallback((nextHeader) => {
    setPaymentHeader(nextHeader);
  }, []);

  const breadcrumbs = step === 1
    ? ['Điểm bán vé', 'Bán vé tại quầy']
    : ['Điểm bán vé', step === 2 ? 'Chọn ghế' : step === 3 ? (paymentHeader?.breadcrumb || 'Thanh toán tại quầy') : 'In vé'];

  const pageTitle = step === 1
    ? 'Bán vé tại quầy'
    : step === 2
      ? 'Chọn ghế'
      : step === 3
        ? (paymentHeader?.title || 'Thanh toán tại quầy')
        : 'Thanh toán thành công';

  const pageSubtitle = step === 1
    ? 'Chọn phim và suất chiếu còn ghế trống.'
    : step === 2
      ? `${movie?.title || ''} • ${showtime ? formatTime(showtime.startTime) : ''} • ${roomName}`
      : step === 3
        ? (paymentHeader?.subtitle || 'Kiểm tra thông tin vé, chọn phương thức và xác nhận thu tiền.')
        : completedBooking?.paymentMethod === 'TRANSFER'
          ? 'Giao dịch chuyển khoản đã hoàn tất. Bạn có thể in vé cho khách hoặc tạo giao dịch mới.'
          : 'Giao dịch tiền mặt đã hoàn tất. Bạn có thể in vé cho khách hoặc tạo giao dịch mới.';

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
      setPaymentHeader(DEFAULT_PAYMENT_HEADER);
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
    const code = completedBooking?.bookingCode;
    if (lock.current || !code) return;
    if (printCount >= 1) {
      setReprintError('');
      setReprintTarget({ bookingCode: code, printCount });
      return;
    }
    lock.current = true;
    setError('');
    try {
      const blob = await fetchStaffBookingPdfBlob(code);
      downloadPdfBlob(blob, code);
      setPrintCount(1);
      setNotice(`Đã xuất vé PDF lần đầu cho đơn ${code}.`);
    } catch (err) {
      const { errorCode, message } = await extractStaffErrorInfo(err);
      if (errorCode === 'TICKET_REPRINT_REASON_REQUIRED') {
        setPrintCount(1);
        setReprintError('');
        setReprintTarget({ bookingCode: code, printCount: 1 });
        return;
      }
      setError(message);
    } finally {
      lock.current = false;
    }
  };

  const closeReprintModal = () => {
    if (isReprinting) return;
    setReprintTarget(null);
    setReprintError('');
  };

  const submitReprintPdf = async ({ reasonCode, reasonDetail }) => {
    const code = reprintTarget?.bookingCode;
    if (!code || isReprinting) return;
    setIsReprinting(true);
    setReprintError('');
    try {
      const blob = await reprintStaffBookingPdfBlob(code, { reasonCode, reasonDetail });
      downloadPdfBlob(blob, code);
      setPrintCount((count) => Math.max(1, count) + 1);
      setReprintTarget(null);
      setNotice(`Đã in lại vé ${code} (đã ghi nhận lý do vào lịch sử).`);
    } catch (err) {
      setReprintError(await extractStaffErrorMessage(err));
    } finally {
      setIsReprinting(false);
    }
  };

  const startNewSale = () => {
    setDate(todayKey());
    setQuery('');
    setFormatFilter('');
    setActiveShowtime(null);
    setSeatMap(null);
    setSelected([]);
    setCompletedBooking(null);
    setPrintCount(0);
    setReprintTarget(null);
    setReprintError('');
    setCheckout(null);
    setHeldIds(new Set());
    setPaymentHeader(DEFAULT_PAYMENT_HEADER);
    setSchedule([]);
    setNotice('');
    setError('');
    if (movies.length > 0) setLoading(true);
    setRefreshTick((tick) => tick + 1);
    setStep(1);
  };

  const isTransferCompleted = completedBooking?.paymentMethod === 'TRANSFER';

  return (
    <div className="flex h-screen min-h-0 overflow-hidden bg-[#f5f6f8] font-sans text-[#202631]">
      <StaffSidebar activeKey="pos" />
      <StaffMobileSidebar
        isOpen={isMobileMenuOpen}
        activeKey="pos"
        onClose={() => setIsMobileMenuOpen(false)}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
        <StaffTopbar
          breadcrumbs={breadcrumbs}
          searchInputRef={step === 1 ? searchInputRef : undefined}
          onNotificationClick={() => setNotice('Hệ thống bán vé tại quầy đang hoạt động ổn định.')}
          onMenuOpen={() => setIsMobileMenuOpen(true)}
          isMobileMenuOpen={isMobileMenuOpen}
        />
        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {notice && (
            <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-[10px] border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-800">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice('')} className="font-semibold hover:underline">Đóng</button>
            </div>
          )}
          <h1 className="text-[24px] leading-tight font-semibold text-[#202631] sm:text-[30px]">{pageTitle}</h1>
          <p className="mt-1.5 text-[14px] text-[#667085]">{pageSubtitle}</p>
          <div className="mt-5 grid max-w-[796px] grid-cols-2 gap-3 sm:grid-cols-4">
            {STEPS.map((label, index) => (
              <div
                key={label}
                className={`rounded-[8px] px-5 py-3 text-[14px] font-semibold ${index === step - 1 ? 'bg-[#fff1f2] text-[#ea384d]' : 'bg-white text-[#667085]'}`}
              >
                {label}
              </div>
            ))}
          </div>

          {step === 1 && (
            <>
              <section className="mt-5 flex flex-col gap-3.5 rounded-[12px] border border-[#e4e7ec] bg-white p-4 sm:flex-row sm:items-end">
                <label className="w-full text-[12px] font-semibold text-[#667085] sm:w-[200px]">
                  Ngày chiếu
                  <StaffDatePicker
                    value={date}
                    onChange={(nextDate) => {
                      if (movies.length > 0) {
                        setSchedule([]);
                        setLoading(true);
                      }
                      setNotice('');
                      setError('');
                      setActiveShowtime(null);
                      setFormatFilter('');
                      setDate(nextDate);
                    }}
                  />
                </label>
                <label className="min-w-0 flex-1 text-[12px] font-semibold text-[#667085]">
                  Tìm kiếm phim
                  <input
                    ref={searchInputRef}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Nhập tên phim cần bán..."
                    className="mt-1.5 h-[38px] w-full rounded-lg border border-[#e4e7ec] px-3 text-xs font-normal text-[#202631] placeholder:text-[#98a2b3] focus:border-[#ea384d] focus:outline-none"
                  />
                </label>
                <label className="w-full text-[12px] font-semibold text-[#667085] sm:w-[180px]">
                  Định dạng
                  <select
                    value={formatFilter}
                    onChange={(event) => setFormatFilter(event.target.value)}
                    disabled={!availableFormats.length}
                    title={availableFormats.length ? undefined : 'Suất chiếu hiện chưa có thông tin định dạng'}
                    className="mt-1.5 h-[38px] w-full rounded-lg border border-[#e4e7ec] bg-white px-2.5 text-xs font-normal text-[#202631] disabled:cursor-not-allowed disabled:bg-[#f9fafb] disabled:text-[#98a2b3]"
                  >
                    <option value="">Tất cả định dạng</option>
                    {availableFormats.map((format) => (
                      <option key={format} value={format}>{format}</option>
                    ))}
                  </select>
                </label>
              </section>

              <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
                <section className="min-w-0 space-y-3">
                  {error && <p role="alert" className="rounded-[12px] border border-[#fecdd3] bg-[#fff1f2] p-3.5 text-xs font-medium text-[#ea384d]">{error}</p>}
                  {loading ? (
                    <div className="rounded-[12px] border border-[#e4e7ec] bg-white p-6 text-sm text-[#667085]">Đang tải lịch chiếu...</div>
                  ) : filtered.length ? (
                    filtered.map(({ movie: item, showtimes }) => {
                      const isMovieSelected = activeShowtime?.movie?.id === item.id;
                      const ageBadgeClass = AGE_BADGE_STYLES[item.ageRating] || 'bg-[#f5f6f8] text-[#667085]';
                      const metaParts = [
                        item.duration ? `${item.duration} phút` : null,
                        item.format || null,
                        item.genres?.length ? item.genres.join(', ') : null,
                      ].filter(Boolean);

                      return (
                        <article
                          key={item.id}
                          className={`rounded-[12px] border bg-white p-[18px] transition ${isMovieSelected ? 'border-[#fecdd3]' : 'border-[#e4e7ec]'}`}
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
                            <span className="w-[74px] shrink-0 self-start rounded-[8px] bg-[#171a21] py-1.5 text-center text-[16px] font-semibold text-white">
                              {item.title.slice(0, 3).toUpperCase()}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-[16px] font-semibold text-[#202631]">{item.title}</h2>
                                {item.ageRating && (
                                  <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${ageBadgeClass}`}>
                                    {item.ageRating}
                                  </span>
                                )}
                              </div>
                              {metaParts.length > 0 && (
                                <p className="mt-1 text-[13px] text-[#667085]">{metaParts.join(' • ')}</p>
                              )}
                              <div className="mt-3 flex flex-wrap gap-2">
                                {showtimes.map((slot) => {
                                  const isSlotSelected = activeShowtime?.showtime?.id === slot.id;
                                  const unavailable = !slot.availableSeats;
                                  return (
                                    <button
                                      key={slot.id}
                                      type="button"
                                      disabled={unavailable}
                                      aria-pressed={isSlotSelected}
                                      onClick={() => setActiveShowtime({ movie: item, showtime: slot })}
                                      className={`rounded-[8px] border px-4 py-2 text-left transition ${
                                        unavailable
                                          ? 'cursor-not-allowed border-[#f2f4f7] bg-[#f9fafb] text-[#98a2b3]'
                                          : isSlotSelected
                                            ? 'border-[#ea384d] bg-[#ea384d] text-white'
                                            : 'border-[#e4e7ec] bg-[#f5f6f8] text-[#202631] hover:border-[#fecdd3]'
                                      }`}
                                    >
                                      <span className="block text-[13px] font-semibold">
                                        {formatTime(slot.startTime)} • {slot.room?.name || slot.roomName || 'Phòng'}
                                      </span>
                                      <span className={`mt-0.5 block text-[11px] font-normal ${isSlotSelected ? 'text-[#ffe4e6]' : 'text-[#667085]'}`}>
                                        {slot.availableSeats} ghế
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  ) : (
                    <div className="rounded-[12px] border border-[#e4e7ec] bg-white p-6 text-center text-sm text-[#667085]">
                      Không tìm thấy suất chiếu còn ghế cho ngày này.
                    </div>
                  )}
                </section>

                <aside className="w-full rounded-[12px] border border-[#e4e7ec] bg-white p-5 xl:w-[320px]">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[16px] font-semibold text-[#202631]">Đơn bán tại quầy</h2>
                    <span className="rounded-md bg-[#f5f6f8] px-2.5 py-1 text-[11px] font-semibold text-[#667085]">Quầy 01</span>
                  </div>
                  <hr className="my-4 border-[#e4e7ec]" />
                  <div className="rounded-[8px] bg-[#f5f6f8] p-3">
                    {activeShowtime ? (
                      <>
                        <p className="text-[13px] font-semibold text-[#202631]">{activeShowtime.movie.title}</p>
                        <p className="mt-1 text-[12px] text-[#667085]">
                          {formatDate(new Date(`${date}T12:00:00`))} • {formatTime(activeShowtime.showtime.startTime)} • {activeShowtime.showtime.room?.name || activeShowtime.showtime.roomName || 'Phòng chiếu'}
                        </p>
                      </>
                    ) : (
                      <p className="text-[12px] text-[#667085]">Chọn phim và suất chiếu để bắt đầu đơn vé.</p>
                    )}
                  </div>
                  <div className="mt-4 space-y-2.5 text-[13px]">
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-[#667085]">Trạng thái phòng</span>
                      {activeShowtime ? (
                        <b className="text-right font-semibold text-[#13834a]">
                          Còn {activeShowtime.showtime.availableSeats}
                          {activeShowtime.showtime.room?.totalSeats ? `/${activeShowtime.showtime.room.totalSeats}` : ''} ghế trống
                        </b>
                      ) : (
                        <b className="font-medium text-[#98a2b3]">Chưa chọn suất</b>
                      )}
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-[#667085]">Giá vé từ</span>
                      <b className="font-semibold text-[#202631]">
                        {activeShowtime?.showtime?.price != null ? `${formatVnd(activeShowtime.showtime.price)} / ghế` : '—'}
                      </b>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!activeShowtime?.showtime?.availableSeats}
                    onClick={() => openSeats(activeShowtime.movie, activeShowtime.showtime)}
                    className="mt-5 w-full rounded-[10px] bg-[#ea384d] py-3 text-[14px] font-semibold text-white transition hover:bg-[#d92d42] disabled:cursor-not-allowed disabled:bg-[#d0d5dd] disabled:text-[#667085]"
                  >
                    Tiếp tục chọn ghế
                  </button>
                </aside>
              </div>
            </>
          )}

          {step === 2 && (
            <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
              <section className="min-w-0 rounded-[12px] border border-[#e4e7ec] bg-white p-4 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[16px] font-semibold text-[#202631]">Sơ đồ ghế • {movie?.title}</h2>
                  <span className="text-xs font-medium text-[#667085]">Chọn tối đa {seatMap?.maxSeats ?? 8} ghế</span>
                </div>
                {error && <p role="alert" className="mb-4 rounded-[10px] border border-[#fecdd3] bg-[#fff1f2] p-3 text-sm font-medium text-[#ea384d]">{error}</p>}
                {seatLoading ? (
                  <div className="p-10 text-center text-sm text-[#667085]">Đang tải sơ đồ ghế...</div>
                ) : seatMap && (
                  <>
                    <SeatMap
                      rows={seatMap.rows}
                      isTaken={(seat) => seat.status === 'TAKEN' && !heldIds.has(seat.id)}
                      selectedIds={selectedIds}
                      onToggle={toggleSeat}
                      theme="light"
                    />
                    <div className="mt-5 flex flex-wrap justify-center gap-5 rounded-[8px] bg-[#f5f6f8] p-3 text-xs font-medium text-[#667085]">
                      <span className="inline-flex items-center gap-2"><span className="h-4 w-4 rounded-[4px] border border-[#e4e7ec] bg-white" />Ghế thường</span>
                      <span className="inline-flex items-center gap-2"><span className="h-4 w-4 rounded-[4px] border border-[#fde68a] bg-[#fffbeb]" />Ghế VIP</span>
                      <span className="inline-flex items-center gap-2"><span className="h-4 w-4 rounded-[4px] border border-[#ea384d] bg-[#ea384d]" />Đang chọn</span>
                      <span className="inline-flex items-center gap-2"><span className="h-4 w-4 rounded-[4px] border border-[#d0d5dd] bg-[#d0d5dd]" />Đã bán</span>
                    </div>
                    <div className="mt-5 flex flex-col-reverse justify-between gap-3 sm:flex-row">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => { seatRequest.current += 1; setStep(1); }}
                        className="min-w-[130px] rounded-[10px] border border-[#e4e7ec] bg-[#eef0f3] px-5 py-3 text-[14px] font-semibold text-[#181d27] transition hover:bg-[#e4e7ec] disabled:opacity-50"
                      >
                        Quay lại
                      </button>
                      <button
                        type="button"
                        disabled={!selected.length || busy}
                        onClick={continueCheckout}
                        className="min-w-[200px] rounded-[10px] bg-[#ea384d] px-5 py-3 text-[14px] font-semibold text-white transition hover:bg-[#d92d42] disabled:cursor-not-allowed disabled:bg-[#d0d5dd] disabled:text-[#667085]"
                      >
                        Tiếp tục thanh toán
                      </button>
                    </div>
                  </>
                )}
              </section>

              <aside className="w-full rounded-[12px] border border-[#e4e7ec] bg-white p-5 xl:w-[320px]">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[16px] font-semibold text-[#202631]">Đơn bán tại quầy</h2>
                  <span className="rounded-md bg-[#f5f6f8] px-2.5 py-1 text-[11px] font-semibold text-[#667085]">Quầy 01</span>
                </div>
                <hr className="my-4 border-[#e4e7ec]" />
                <div className="rounded-[8px] bg-[#f5f6f8] p-3">
                  <p className="text-[13px] font-semibold text-[#202631]">{movie?.title}</p>
                  <p className="mt-1 text-[12px] text-[#667085]">{formatDate(new Date(`${date}T12:00:00`))} • {showtime && formatTime(showtime.startTime)} • {roomName}</p>
                </div>
                <div className="mt-4 space-y-2.5 text-[13px]">
                  <p className="flex justify-between gap-3">
                    <span className="shrink-0 text-[#667085]">Ghế đã chọn</span>
                    <b className="text-right font-semibold text-[#ea384d]">{selected.length ? formatSeatList(selected) : 'Chưa chọn'}</b>
                  </p>
                  <p className="flex justify-between gap-3"><span className="text-[#667085]">Số lượng</span><b>{selected.length} vé</b></p>
                  <p className="flex justify-between gap-3"><span className="text-[#667085]">Tạm tính</span><b>{formatVnd(subtotal)}</b></p>
                  <p className="flex justify-between gap-3"><span className="text-[#667085]">Giảm giá</span><b>{formatVnd(0)}</b></p>
                </div>
                <hr className="my-4 border-[#e4e7ec]" />
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[14px] font-semibold text-[#202631]">Tổng thanh toán</span>
                  <strong className="text-[18px] font-semibold text-[#ea384d]">{formatVnd(subtotal)}</strong>
                </div>
              </aside>
            </div>
          )}

          {step === 3 && (
            <StaffCounterPayment
              movie={movie}
              showtime={showtime}
              date={date}
              seats={selected}
              checkout={checkout}
              onBack={backToSeats}
              onHeaderChange={handleHeaderChange}
              onComplete={(booking) => {
                heldShowtime.current = null;
                setCompletedBooking(booking);
                setPrintCount(0);
                setReprintTarget(null);
                setReprintError('');
                setStep(4);
              }}
            />
          )}

          {step === 4 && (
            <>
              {error && <p role="alert" className="mt-4 rounded-[10px] border border-[#fecdd3] bg-[#fff1f2] p-3 text-sm font-medium text-[#ea384d]">{error}</p>}
              <section className="mt-5 rounded-[14px] border border-[#e4e7ec] bg-white p-8 text-center">
                <div className="mx-auto flex h-[68px] w-[68px] items-center justify-center rounded-full bg-[#ecfdf3] text-[#13834a]">
                  <CheckCircle2 className="h-9 w-9" />
                </div>
                <h2 className="mt-4 text-[24px] font-semibold text-[#13834a]">Thanh toán thành công</h2>
                <p className="mt-3 text-[34px] font-semibold text-[#202631]">
                  {formatVnd(completedBooking?.amountDue ?? completedBooking?.totalAmount ?? 0)}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    disabled={!completedBooking?.bookingCode}
                    onClick={printTicket}
                    className="min-w-[180px] rounded-[10px] bg-[#ea384d] px-6 py-3 text-[14px] font-semibold text-white transition hover:bg-[#d92d42] disabled:opacity-50"
                  >
                    {printCount >= 1 ? 'In lại vé (cần lý do)' : 'In vé'}
                  </button>
                  <button
                    type="button"
                    onClick={startNewSale}
                    className="min-w-[190px] rounded-[10px] border border-[#e4e7ec] bg-[#eef0f3] px-6 py-3 text-[14px] font-semibold text-[#202631] transition hover:bg-[#e4e7ec]"
                  >
                    Tạo giao dịch mới
                  </button>
                </div>
              </section>
              <div className="mt-5 grid gap-5 lg:grid-cols-2">
                <section className="rounded-[12px] border border-[#e4e7ec] bg-white p-[18px]">
                  <h2 className="text-[15px] font-semibold text-[#202631]">Thông tin vé đã xuất</h2>
                  <hr className="my-3.5 border-[#e4e7ec]" />
                  <div className="divide-y divide-[#e4e7ec] text-[13px]">
                    <p className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                      <span className="text-[#667085]">Mã vé / Mã đơn</span>
                      <b className="text-[15px] font-semibold text-[#ea384d]">{completedBooking?.bookingCode}</b>
                    </p>
                    <p className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-[#667085]">Tên phim</span>
                      <b className="text-right font-semibold text-[#202631]">{movie?.title}</b>
                    </p>
                    <p className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-[#667085]">Suất chiếu</span>
                      <b className="text-right font-semibold text-[#202631]">
                        {showtime ? `${formatDate(new Date(`${date}T12:00:00`))} • ${formatTime(showtime.startTime)} • ${roomName}` : '—'}
                      </b>
                    </p>
                    <p className="flex items-center justify-between gap-3 py-2.5 last:pb-0">
                      <span className="text-[#667085]">Ghế đã chọn</span>
                      <b className="text-right font-semibold text-[#202631]">{formatSeatList(selected)} ({selected.length} vé)</b>
                    </p>
                  </div>
                </section>
                <section className="rounded-[12px] border border-[#e4e7ec] bg-white p-[18px]">
                  <h2 className="text-[15px] font-semibold text-[#202631]">
                    Chi tiết thanh toán {isTransferCompleted ? 'chuyển khoản' : 'tiền mặt'}
                  </h2>
                  <hr className="my-3.5 border-[#e4e7ec]" />
                  <div className="divide-y divide-[#e4e7ec] text-[13px]">
                    <p className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                      <span className="text-[#667085]">Phương thức</span>
                      <b className="font-semibold text-[#202631]">{isTransferCompleted ? 'Chuyển khoản VietQR' : 'Tiền mặt tại quầy'}</b>
                    </p>
                    <p className="flex items-center justify-between gap-3 py-2.5 last:pb-0">
                      <span className="text-[#667085]">Tổng tiền vé</span>
                      <b className="font-semibold text-[#202631]">{formatVnd(completedBooking?.amountDue ?? completedBooking?.totalAmount ?? 0)}</b>
                    </p>
                    {!isTransferCompleted && (
                      <>
                        <p className="flex items-center justify-between gap-3 py-2.5">
                          <span className="text-[#667085]">Tiền khách đưa</span>
                          <b className="font-semibold text-[#202631]">{formatVnd(completedBooking?.amountPaid || 0)}</b>
                        </p>
                        <p className="flex items-center justify-between gap-3 py-2.5 last:pb-0">
                          <span className="text-[#667085]">Tiền thối lại</span>
                          <b className="text-[16px] font-semibold text-[#13834a]">{formatVnd(completedBooking?.changeAmount || 0)}</b>
                        </p>
                      </>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}
        </main>
      </div>
      <ReprintReasonModal
        key={reprintTarget?.bookingCode ?? 'closed-pos-reprint'}
        target={reprintTarget}
        isSubmitting={isReprinting}
        errorMessage={reprintError}
        onClose={closeReprintModal}
        onSubmit={submitReprintPdf}
      />
    </div>
  );
}
