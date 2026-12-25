import { useCallback, useEffect, useState } from 'react';
import { AlertOctagon, CheckCircle2, QrCode, ShieldCheck, X } from 'lucide-react';
import {
  confirmSeatCheckin,
  extractStaffErrorInfo,
  lookupCheckinByQr,
} from '../api/staffBookingApi';
import {
  formatDateTimeFull,
  formatTicketShowtime,
  parseQrBookingCode,
} from '../utils/staffBookingFormat';
import { BookingChannelBadge } from './StaffBookingStatusBadge';
import QrScannerModal from './QrScannerModal';

function getInitialSelectedSeats(data) {
  const seats = Array.isArray(data?.seats) ? data.seats : [];
  if (data?.scannedSeatCode) {
    const matched = seats.find((s) => s.seatCode === data.scannedSeatCode && !s.checkedIn);
    return matched ? [matched.seatCode] : [];
  }
  return seats.filter((s) => !s.checkedIn).map((s) => s.seatCode);
}

/** Luồng soát vé vào rạp 1 lần dùng: tái sử dụng QrScannerModal để quét -> đối chiếu ghế -> xác nhận. */
export default function SeatCheckinModal({ isOpen, onClose, onCheckedIn }) {
  const [lookupData, setLookupData] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [checkedInResult, setCheckedInResult] = useState(null);

  const resetToScan = useCallback(() => {
    setLookupData(null);
    setSelectedSeats([]);
    setSubmitError('');
    setCheckedInResult(null);
  }, []);

  const handleClose = useCallback(() => {
    if (isSubmitting) return;
    resetToScan();
    onClose();
  }, [isSubmitting, onClose, resetToScan]);

  useEffect(() => {
    if (!isOpen || !lookupData) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, lookupData, isSubmitting, handleClose]);

  const handleScanCode = useCallback(async (rawText) => {
    const code = parseQrBookingCode(rawText);
    if (!code) {
      throw new Error('Mã QR không hợp lệ hoặc không tồn tại');
    }
    const data = await lookupCheckinByQr(code);
    setLookupData(data);
    setSelectedSeats(getInitialSelectedSeats(data));
    setSubmitError('');
    setCheckedInResult(null);
  }, []);

  if (!isOpen) return null;

  if (!lookupData) {
    return (
      <QrScannerModal
        isOpen={isOpen}
        title="Soát vé vào rạp — Quét mã QR"
        subtitle="Quét QR từng ghế (VD: GLX-...-B5) hoặc QR đơn đặt vé để đối chiếu"
        onClose={handleClose}
        onScanCode={handleScanCode}
      />
    );
  }

  const seats = Array.isArray(lookupData.seats) ? lookupData.seats : [];
  const checkedInSeats = seats.filter((s) => s.checkedIn);
  const isBlockedAlreadyUsed = Boolean(lookupData.alreadyUsed) && !checkedInResult;
  const isBlockedExpired = Boolean(lookupData.expired) && !checkedInResult;
  const isReadyToConfirm = !checkedInResult && !isBlockedAlreadyUsed && !isBlockedExpired;
  const canConfirm = isReadyToConfirm && selectedSeats.length > 0;
  const highlightedSeats = lookupData.scannedSeatCode
    ? [lookupData.scannedSeatCode]
    : seats.map((s) => s.seatCode);

  const toggleSeat = (seatCode) => {
    setSelectedSeats((prev) =>
      prev.includes(seatCode) ? prev.filter((code) => code !== seatCode) : [...prev, seatCode],
    );
  };

  const handleConfirmCheckin = async () => {
    if (!canConfirm || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError('');
    try {
      const result = await confirmSeatCheckin({
        bookingCode: lookupData.bookingCode,
        seatCodes: selectedSeats,
      });
      setCheckedInResult(result);
      const newlyChecked = new Set(result?.checkedInSeats ?? selectedSeats);
      setLookupData((current) =>
        current
          ? {
              ...current,
              seats: (current.seats ?? []).map((seat) =>
                newlyChecked.has(seat.seatCode)
                  ? {
                      ...seat,
                      checkedIn: true,
                      checkedInAt: result?.checkedInAt,
                      checkedInByName: result?.checkedInByName,
                    }
                  : seat,
              ),
            }
          : current,
      );
      setSelectedSeats([]);
      onCheckedIn?.(result);
    } catch (err) {
      const { errorCode, message } = await extractStaffErrorInfo(err);
      setSubmitError(message);
      if (errorCode === 'TICKET_SEAT_ALREADY_CHECKED_IN') {
        try {
          const refreshed = await lookupCheckinByQr(
            lookupData.scannedSeatCode || lookupData.bookingCode,
          );
          setLookupData(refreshed);
          setSelectedSeats(getInitialSelectedSeats(refreshed));
        } catch {
          // Giữ nguyên thông báo lỗi 409 vừa nhận
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="seat-checkin-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[2px] sm:p-4"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94vh] w-full max-w-[520px] flex-col overflow-hidden rounded-2xl border border-[#e7e9ed] bg-white shadow-2xl"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#f1f5f9] px-5 sm:h-16 sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#dc2626]" aria-hidden="true" />
            <h2 id="seat-checkin-title" className="text-[17px] font-bold text-[#202631] sm:text-[18px]">
              Đối chiếu &amp; Soát vé vào rạp
            </h2>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleClose}
            aria-label="Đóng hộp thoại soát vé"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f8fafc] text-[#475569] transition hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 sm:px-6">
          {/* Cảnh báo ĐỎ toàn khung nếu vé đã soát trước đó */}
          {isBlockedAlreadyUsed && (
            <div
              role="alert"
              className="rounded-xl border-2 border-[#dc2626] bg-[#fef2f2] p-3.5 text-[#991b1b]"
            >
              <div className="flex items-center gap-2 text-[15px] font-extrabold text-[#dc2626]">
                <AlertOctagon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>CẢNH BÁO: VÉ ĐÃ ĐƯỢC SỬ DỤNG</span>
              </div>
              <p className="mt-1 text-[12px] font-medium">
                Không cho phép vào rạp lại bằng mã QR cũ. Lịch sử soát vé:
              </p>
              <ul className="mt-1.5 space-y-1 text-[12px]">
                {checkedInSeats.map((seat) => (
                  <li key={seat.seatCode} className="font-semibold text-[#7f1d1d]">
                    • Ghế <span className="underline">{seat.seatCode}</span>: đã soát lúc{' '}
                    {formatDateTimeFull(seat.checkedInAt)} bởi{' '}
                    {seat.checkedInByName || 'Nhân viên rạp'}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {isBlockedExpired && !isBlockedAlreadyUsed && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border-2 border-[#dc2626] bg-[#fef2f2] p-3.5 text-[13px] font-semibold text-[#b91c1c]"
            >
              <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Suất chiếu đã kết thúc — không thể soát vé vào rạp.</span>
            </div>
          )}

          {checkedInResult && (
            <div
              role="status"
              className="rounded-xl border-2 border-[#16a34a] bg-[#f0fdf4] p-3.5 text-[#166534]"
            >
              <div className="flex items-center gap-2 text-[15px] font-bold text-[#15803d]">
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Đã xác nhận vào rạp thành công!</span>
              </div>
              <p className="mt-1 text-[13px]">
                Ghế <strong>{(checkedInResult.checkedInSeats ?? []).join(', ')}</strong> •{' '}
                {formatDateTimeFull(checkedInResult.checkedInAt)} ({checkedInResult.checkedInByName})
              </p>
            </div>
          )}

          {/* Thẻ phóng to SỐ GHẾ để nhân viên cửa đối chiếu nhanh */}
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
              isBlockedAlreadyUsed || isBlockedExpired
                ? 'border-[#fecaca] bg-[#fef2f2]/60'
                : 'border-[#bbf7d0] bg-[#f0fdf4]'
            }`}
          >
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-wider text-[#475569] uppercase">
                {lookupData.scannedSeatCode ? 'Ghế trên mã QR vừa quét' : 'Các ghế trong đơn'}
              </p>
              <p className="mt-0.5 text-[13px] font-semibold text-[#202631]">
                {lookupData.room?.name || '--'} • {formatTicketShowtime(lookupData.showtime?.startsAt)}
              </p>
            </div>
            <span
              className={`shrink-0 text-[32px] leading-none font-black tracking-tight sm:text-[36px] ${
                isBlockedAlreadyUsed || isBlockedExpired ? 'text-[#dc2626]' : 'text-[#15803d]'
              }`}
            >
              {highlightedSeats.join(', ') || '--'}
            </span>
          </div>

          {/* Thông tin phim & khách hàng */}
          <dl className="grid grid-cols-1 gap-x-4 gap-y-2 rounded-xl border border-[#e7e9ed] bg-[#f8fafc] p-3.5 text-[13px] sm:grid-cols-2">
            <div className="sm:col-span-2">
              <dt className="text-[12px] text-[#475569]">Phim</dt>
              <dd className="font-bold text-[#202631]">{lookupData.movie?.title || '--'}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#475569]">Mã đặt vé</dt>
              <dd className="mt-0.5 flex flex-wrap items-center gap-1.5 font-semibold text-[#202631]">
                <span>{lookupData.bookingCode}</span>
                <BookingChannelBadge channel={lookupData.channel} />
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#475569]">Khách hàng</dt>
              <dd className="font-medium text-[#202631]">
                {lookupData.customer?.name || '--'}
                {lookupData.customer?.phoneNumber ? ` (${lookupData.customer.phoneNumber})` : ''}
              </dd>
            </div>
          </dl>

          {/* Danh sách từng ghế (hỗ trợ chọn ghế khi quét QR đơn nhiều ghế) */}
          <div>
            <p className="mb-1.5 text-[12px] font-semibold text-[#334155]">
              Trạng thái từng ghế ({seats.filter((s) => s.checkedIn).length}/{seats.length} đã vào rạp)
            </p>
            <div className="space-y-1.5">
              {seats.map((seat) => {
                const isSelected = selectedSeats.includes(seat.seatCode);
                const disabled =
                  seat.checkedIn || isBlockedExpired || Boolean(checkedInResult);
                return (
                  <label
                    key={seat.seatCode}
                    className={`flex min-h-[42px] items-center justify-between rounded-lg border px-3.5 py-2 text-[13px] focus-within:ring-2 focus-within:ring-[#16a34a]/30 ${
                      seat.checkedIn
                        ? 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]'
                        : isSelected
                          ? 'cursor-pointer border-[#16a34a] bg-[#f0fdf4] text-[#166534]'
                          : 'cursor-pointer border-[#cbd5e1] bg-white text-[#334155]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={seat.checkedIn ? false : isSelected}
                        onChange={() => toggleSeat(seat.seatCode)}
                        className="h-4 w-4 accent-[#16a34a] disabled:opacity-40"
                      />
                      <span className="font-bold">{seat.seatCode}</span>
                      <span className="rounded bg-white/80 px-1.5 py-0.5 text-[12px] font-medium text-[#475569]">
                        {seat.seatType === 'VIP' ? 'VIP' : 'Thường'}
                      </span>
                    </div>
                    <span className="text-[12px] font-semibold">
                      {seat.checkedIn
                        ? `Đã vào • ${formatDateTimeFull(seat.checkedInAt)}`
                        : 'Chưa vào rạp'}
                    </span>
                  </label>
                );
              })}
            </div>
            {isReadyToConfirm && selectedSeats.length === 0 && (
              <p className="mt-1.5 text-[12px] font-medium text-[#b45309]">
                Vui lòng tick ít nhất 1 ghế chưa vào rạp để xác nhận.
              </p>
            )}
          </div>

          {submitError && (
            <p
              role="alert"
              className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[12px] font-semibold text-[#b91c1c]"
            >
              {submitError}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[#f1f5f9] bg-[#f8fafc] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={resetToScan}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-white px-4 text-[13px] font-semibold text-[#334155] transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] disabled:opacity-50 sm:w-auto"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            <span>Quét vé tiếp theo</span>
          </button>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleClose}
              className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-4 text-[13px] font-semibold text-[#334155] transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] disabled:opacity-50 sm:w-auto"
            >
              Đóng
            </button>
            {isReadyToConfirm && (
              <button
                type="button"
                disabled={!canConfirm || isSubmitting}
                onClick={handleConfirmCheckin}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#16a34a] px-5 text-[13px] font-semibold text-white transition hover:bg-green-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16a34a] disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSubmitting
                    ? 'Đang xác nhận...'
                    : `Xác nhận vào rạp (${selectedSeats.length})`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
