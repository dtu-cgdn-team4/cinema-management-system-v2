import { ArrowRight, Check } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { Link, useParams } from 'react-router-dom';
import spinner from '../../../assets/spinner.svg';
import { formatDate, formatTime, formatVnd, toDateKey, weekdayName } from '../../../utils/format';
import { handleMovieImageError } from '@/utils/imageFallback';
import useMemberTicketDetail from '../../tickets/hooks/useMemberTicketDetail';
import BookingHeader from '../components/BookingHeader';

const METHOD_NAME = { PAYPAL: 'PayPal', VNPAY: 'VNPAY' };

/** "F06, F07 (VIP)": nhóm ghế theo loại, chỉ ghi chú loại VIP như Figma. */
const seatText = (seats) =>
  ['THUONG', 'VIP']
    .map((type) => {
      const labels = seats
        .filter((seat) => seat.type === type)
        .map((seat) => `${seat.rowName}${String(seat.number).padStart(2, '0')}`);
      if (labels.length === 0) return null;
      return labels.join(', ') + (type === 'VIP' ? ' (VIP)' : '');
    })
    .filter(Boolean)
    .join('; ');

function Field({ label, children, className = '' }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-[10px] font-semibold tracking-wider text-muted uppercase">{label}</dt>
      <dd className={`text-sm font-semibold ${className}`}>{children}</dd>
    </div>
  );
}

/**
 * SRS 6.2.4 Đặt vé – Thông tin đặt vé, giao diện theo frame "Đặt vé thành công" của Figma. Trang thanh toán đưa
 * khách tới đây sau khi cổng báo thành công; dữ liệu lấy từ chi tiết vé của thành viên nên tải lại trang vẫn xem được.
 */
export default function BookingSuccessPage() {
  const { bookingCode } = useParams();
  const { ticket, isLoading, error } = useMemberTicketDetail(bookingCode);

  if (!ticket) {
    return (
      <div className="min-h-screen">
        <BookingHeader step={4} />
        <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3.5 px-4 text-center">
          {isLoading ? (
            <>
              <img src={spinner} alt="" className="animate-spin" />
              <p className="text-sm font-semibold">Đang tải thông tin vé…</p>
            </>
          ) : (
            <>
              <p role="alert" className="text-sm font-semibold text-red-300">
                {error}
              </p>
              <Link to="/tai-khoan/ve-da-dat" className="text-xs text-white underline">
                Xem vé của tôi
              </Link>
            </>
          )}
        </main>
      </div>
    );
  }

  const { movie, cinema, room, showtime, seats, recipient } = ticket;
  const payment = ticket.payments.find((item) => item.status === 'THANH_CONG');
  const day = toDateKey(showtime.startsAt) === toDateKey(new Date()) ? 'Hôm nay' : weekdayName(showtime.startsAt);

  return (
    <div className="min-h-screen">
      <BookingHeader step={4} />

      <main className="mx-auto flex max-w-174 flex-col items-center gap-8 px-4 pt-12 pb-16">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-16 place-items-center rounded-full border border-ok/30 bg-ok/10 text-ok">
            <Check size={30} strokeWidth={1.5} absoluteStrokeWidth />
          </span>
          <h1 className="font-display text-[32px] leading-10 font-bold tracking-tight uppercase">Đặt vé thành công</h1>
          <p className="max-w-lg text-sm text-zinc-300">
            Cảm ơn bạn đã chọn Galaxy Cinema. Mã đặt vé và vé QR được gửi tới{' '}
            <span className="font-semibold text-white">{recipient.email}</span>.
          </p>
        </div>

        <section className="flex w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface md:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-5 p-6">
            <div className="flex items-center gap-4">
              {movie.posterUrl ? (
                <img
                  src={movie.posterUrl}
                  alt={`Poster ${movie.title}`}
                  onError={handleMovieImageError}
                  className="h-24 w-16 shrink-0 rounded-lg border border-line object-cover"
                />
              ) : (
                <div className="h-24 w-16 shrink-0 rounded-lg border border-line bg-card" />
              )}
              <div className="flex min-w-0 flex-col items-start gap-1.5">
                <div className="flex gap-1.5 text-[10px] leading-4 font-bold">
                  <span className="rounded border border-brand/40 bg-brand/15 px-1.5 text-brand">{movie.ageRating}</span>
                  <span className="rounded border border-info/40 bg-info/15 px-1.5 text-info">2D</span>
                </div>
                <h2 className="text-lg leading-6 font-bold">{movie.title}</h2>
                <p className="text-xs text-muted">{movie.durationMinutes} phút</p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5">
              <Field label="Rạp chiếu">{cinema.name}</Field>
              <Field label="Phòng chiếu">{room.name}</Field>
              <Field label="Ngày chiếu">
                {day}, {formatDate(showtime.startsAt)}
              </Field>
              <Field label="Suất chiếu" className="text-brand">
                {formatTime(showtime.startsAt)} – {formatTime(showtime.endsAt)}
              </Field>
              <Field label="Ghế">{seatText(seats)}</Field>
            </dl>
          </div>

          <div className="flex flex-col items-center justify-center gap-3 border-t border-dashed border-line bg-card/60 px-6 py-6 text-center md:w-64 md:border-t-0 md:border-l">
            <p className="text-[10px] font-semibold tracking-wider text-muted uppercase">Mã đặt vé</p>
            <p className="font-mono text-lg font-bold tracking-wider">{ticket.bookingCode}</p>
            <div role="img" aria-label={`Mã QR cho vé ${ticket.bookingCode}`} className="rounded-xl bg-white p-2.5">
              <QRCodeCanvas value={ticket.bookingCode} size={132} level="M" />
            </div>
            <p className="max-w-48 text-[11px] text-muted">Đưa mã QR cho nhân viên tại quầy hoặc cửa soát vé.</p>
          </div>
        </section>

        <div className="flex w-full flex-wrap items-center justify-between gap-4 px-1">
          <div className="flex items-center gap-3 text-xs">
            <span className="rounded border border-ok/30 bg-ok/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-ok uppercase">
              Đã thanh toán
            </span>
            {payment && (
              <span className="text-muted">
                {METHOD_NAME[payment.method] ?? payment.method} • {formatDate(payment.occurredAt)}{' '}
                {formatTime(payment.occurredAt)}
              </span>
            )}
          </div>
          <p className="flex items-baseline gap-3">
            <span className="text-xs text-muted">Tổng thanh toán</span>
            <span className="text-2xl font-black">{formatVnd(ticket.totalAmount)}</span>
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Link
            to="/"
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-linear-to-r from-brand to-brand-dark px-12 text-xs font-bold tracking-wider uppercase shadow-[0_8px_15px_-3px_rgb(234_56_77/0.3)] transition hover:brightness-110"
          >
            Về trang chủ
            <ArrowRight size={16} strokeWidth={1.5} absoluteStrokeWidth />
          </Link>
          <Link
            to="/tai-khoan/ve-da-dat"
            className="flex h-11 items-center justify-center rounded-xl border border-line bg-page px-12 text-xs font-semibold transition hover:border-white/20"
          >
            Xem vé của tôi
          </Link>
        </div>

        <p className="text-center text-[11px] text-muted">
          Vui lòng có mặt trước giờ chiếu 15 phút. Vé đã đặt không thể huỷ, đổi suất hoặc hoàn tiền.
        </p>
      </main>
    </div>
  );
}
