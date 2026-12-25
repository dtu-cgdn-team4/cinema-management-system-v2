import { ArrowLeft, CircleAlert, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { errorMessage } from '../../../services/apiClient';
import { formatVnd, toDateKey } from '../../../utils/format';
import { confirmBooking, createPayment } from '../../payment/api/paymentApi';
import { getSeatMap } from '../api/seatApi';
import BookingHeader from '../components/BookingHeader';
import BookingSummary from '../components/BookingSummary';
import HoldCountdown from '../components/HoldCountdown';
import MovieBanner from '../components/MovieBanner';
import StatusDialog from '../components/StatusDialog';
import { AGE_NOTE } from '../utils/ageNote';
import { clearHold, loadHold, saveHold } from '../utils/heldSeats';

// Backend chỉ có PayPal và VNPAY (task 6.2.1.3a); MoMo, ZaloPay, QR, ATM trong Figma gom vào VNPAY.
const METHODS = [
  {
    id: 'PAYPAL',
    name: 'PayPal',
    logoClass: 'bg-[#0019ff] text-white',
    description: 'Đăng nhập tài khoản PayPal để xác nhận, trừ tiền bằng USD quy đổi.',
  },
  {
    id: 'VNPAY',
    name: 'VNPAY',
    logoClass: 'bg-white text-[#005baa]',
    description: 'Thẻ ATM nội địa, thẻ quốc tế hoặc quét mã QR bằng ứng dụng ngân hàng.',
  },
];

const methodName = (id) => METHODS.find((method) => method.id === id)?.name ?? 'Cổng thanh toán';

const PRIMARY_BUTTON = 'h-10 rounded-lg bg-brand text-xs font-semibold transition hover:brightness-110';
const SECONDARY_BUTTON =
  'h-10 rounded-lg border border-line bg-card text-xs font-semibold transition hover:border-white/20';

function Section({ title, hint, children }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-page p-6">
      <div className="flex flex-col gap-1.5">
        <h2 className="flex items-center gap-2 font-display text-base leading-6 font-bold uppercase">
          <span className="size-2 rounded-full bg-brand" />
          {title}
        </h2>
        <p className="text-xs text-muted">{hint}</p>
      </div>
      {children}
    </section>
  );
}

/**
 * SRS 6.2.3 Đặt vé – Xác nhận đặt vé, giao diện theo frame "Trang thanh toán" và các trạng thái "Thanh toán – …"
 * của Figma. Vào trang thì chốt giá và khuyến mãi tự động (Q&A #25, #57); bấm thanh toán thì backend chốt lại rồi
 * trả URL cổng thanh toán. Không có bước nhập người nhận: vé gửi tới tài khoản đặt (Q&A #56).
 */
export default function CheckoutPage() {
  const { showtimeId } = useParams();
  const navigate = useNavigate();
  // { movie, showtime } từ bước chọn ghế; { paymentFailed, expired } từ trang cổng thanh toán đưa khách về
  const { state } = useLocation();
  const { user } = useAuth();

  const [hold] = useState(() => loadHold(showtimeId));
  const [movie, setMovie] = useState(state?.movie);
  const [showtime, setShowtime] = useState(state?.showtime);
  const [checkout, setCheckout] = useState(null);
  // Mã đã áp lưu cùng lượt giữ ghế: quay về từ cổng thanh toán vẫn trả đúng số tiền như lần trước
  const [code, setCode] = useState(hold?.promotionCode ?? '');
  const [appliedCode, setAppliedCode] = useState(hold?.promotionCode ?? null);
  const [promoError, setPromoError] = useState(null);
  const [applying, setApplying] = useState(false);
  const [method, setMethod] = useState(state?.paymentFailed ?? 'PAYPAL');
  // Đã đồng ý điều khoản trước khi sang cổng thanh toán thì không bắt tick lại khi thanh toán lại
  const [agreed, setAgreed] = useState(Boolean(state?.paymentFailed));
  const [termsError, setTermsError] = useState(false);
  const [error, setError] = useState(null);
  const [paying, setPaying] = useState(false);
  const [dialog, setDialog] = useState(() =>
    !hold || state?.expired ? 'expired' : state?.paymentFailed ? 'failed' : null,
  );

  // business-rules: hết 10 phút thì nhả ghế, khách chọn lại ghế
  const expire = useCallback(() => {
    clearHold();
    setPaying(false);
    setDialog('expired');
  }, []);

  const onError = useCallback(
    (err, show) => (err?.response?.status === 409 ? expire() : show(errorMessage(err))),
    [expire],
  );

  // state từ bước chọn ghế chỉ để hiện ngay; vào thẳng trang hoặc quay về từ cổng thanh toán thì không có state
  useEffect(() => {
    getSeatMap(showtimeId).then(
      (map) => {
        setMovie(map.movie);
        setShowtime(map.showtime);
      },
      (err) => setError(errorMessage(err)),
    );
  }, [showtimeId]);

  useEffect(() => {
    if (!hold) return;
    confirmBooking(showtimeId, hold.promotionCode ?? null).then(setCheckout, (err) => onError(err, setError));
  }, [showtimeId, hold, onError]);

  const applyCode = async (event) => {
    event.preventDefault();
    const typed = code.trim() || null;
    setPromoError(null);
    setApplying(true);
    try {
      setCheckout(await confirmBooking(showtimeId, typed));
      setAppliedCode(typed);
      saveHold({ ...hold, promotionCode: typed });
    } catch (err) {
      onError(err, setPromoError);
    } finally {
      setApplying(false);
    }
  };

  const pay = async () => {
    if (!agreed) {
      setTermsError(true);
      return;
    }
    setDialog(null);
    setError(null);
    setPaying(true);
    try {
      const { paymentUrl } = await createPayment(showtimeId, { method, promotionCode: appliedCode });
      window.location.assign(paymentUrl);
    } catch (err) {
      setPaying(false);
      onError(err, setError);
    }
  };

  const backToSeats = `/dat-ve/suat-chieu/${showtimeId}/chon-ghe`;
  const backToSchedule = showtime
    ? `/lich-chieu?cinemaId=${showtime.cinemaId}&date=${toDateKey(showtime.startTime)}`
    : '/lich-chieu';
  const seats = checkout?.seats.map(({ seatId, ...seat }) => ({ id: seatId, ...seat })) ?? hold?.seats ?? [];
  const seatLabels = seats.map((seat) => seat.label).join(', ');
  const discount = checkout?.discountAmount ?? 0;
  // Mã khách nhập hợp lệ nhưng giảm ít hơn khuyến mãi tự động thì đơn dùng khuyến mãi tự động (Q&A #57)
  const codeLost = appliedCode && checkout?.promotionCode?.toUpperCase() !== appliedCode.toUpperCase();

  return (
    <div className="min-h-screen">
      <BookingHeader step={3} />
      {movie && <MovieBanner movie={movie} backTo={backToSchedule} />}

      <main className="mx-auto flex max-w-304 flex-col gap-8 px-4 pt-8 pb-16 lg:flex-row lg:items-start xl:px-0">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <Link
            to={backToSeats}
            state={{ movie, showtime }}
            className="flex items-center gap-1.75 self-start text-xs text-muted transition hover:text-white"
          >
            <ArrowLeft size={14} strokeWidth={1.5} absoluteStrokeWidth />
            Quay lại chọn ghế
          </Link>

          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2">
              <h1 className="font-display text-[26px] leading-8 font-bold uppercase">Xác nhận &amp; thanh toán</h1>
              <p className="text-xs text-muted">
                Kiểm tra thông tin nhận vé và chọn phương thức thanh toán. Vé chỉ được đặt khi thanh toán thành công.
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[10px] text-muted">Bước cuối</span>
          </div>

          <Section title="Thông tin nhận vé" hint="Mã đặt vé và vé QR được gửi tới email của tài khoản đặt vé.">
            <dl className="grid gap-3 text-xs sm:grid-cols-3">
              {[
                ['Họ tên', user?.fullName],
                ['Email', user?.email],
                ['Số điện thoại', user?.phoneNumber],
              ].map(([label, value]) => (
                <div key={label} className="flex min-w-0 flex-col gap-1">
                  <dt className="text-muted">{label}</dt>
                  <dd className="truncate font-semibold">{value || '—'}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section
            title="Mã giảm giá"
            hint="Mỗi đơn áp dụng tối đa 1 khuyến mãi, không cộng dồn với đổi điểm. Điểm chỉ đổi tại quầy."
          >
            <form onSubmit={applyCode} className="flex gap-3">
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                maxLength={50}
                placeholder="Nhập mã giảm giá (VD: GALAXY20)"
                aria-label="Mã giảm giá"
                aria-invalid={Boolean(promoError)}
                className={`h-10 min-w-0 flex-1 rounded-lg border bg-card px-3.5 text-xs outline-none placeholder:text-zinc-500 focus:border-brand/60 ${
                  promoError ? 'border-brand' : 'border-line'
                }`}
              />
              <button
                type="submit"
                disabled={applying || !hold}
                className="h-10 shrink-0 rounded-lg border border-brand/40 bg-brand/10 px-4 text-xs font-bold text-brand uppercase transition hover:bg-brand/20 disabled:opacity-60"
              >
                {applying ? 'Đang áp dụng…' : 'Áp dụng'}
              </button>
            </form>
            {promoError && (
              <p role="alert" className="flex items-center gap-1.5 text-[11px] text-red-300">
                <CircleAlert size={12} className="shrink-0" />
                {promoError}
              </p>
            )}
            {discount > 0 && (
              <p className="text-[11px] text-ok">
                {codeLost
                  ? `Mã ${appliedCode} giảm ít hơn khuyến mãi "${checkout.promotionTitle}" nên đơn áp dụng khuyến mãi này.`
                  : `Đang áp dụng "${checkout.promotionTitle}": giảm ${formatVnd(discount)}.`}
              </p>
            )}
          </Section>

          <Section title="Phương thức thanh toán" hint="Chọn một phương thức để tiếp tục thanh toán.">
            <div role="radiogroup" aria-label="Phương thức thanh toán" className="flex flex-col gap-3">
              {METHODS.map((option) => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-center gap-3.5 rounded-xl border px-3.5 py-3 transition ${
                    method === option.id ? 'border-brand bg-brand/10' : 'border-line bg-card hover:border-white/20'
                  }`}
                >
                  <span
                    className={`grid h-10 w-12 shrink-0 place-items-center rounded-lg text-[10px] font-black ${option.logoClass}`}
                  >
                    {option.name}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-semibold">{option.name}</span>
                    <span className="text-[11px] text-muted">{option.description}</span>
                  </span>
                  <input
                    type="radio"
                    name="payment-method"
                    value={option.id}
                    checked={method === option.id}
                    onChange={() => setMethod(option.id)}
                    className="size-4 shrink-0 accent-brand"
                  />
                </label>
              ))}
            </div>
            <p className="flex items-center gap-2 text-[11px] text-muted">
              <ShieldCheck size={14} className="shrink-0 text-ok" />
              Galaxy không lưu thông tin thẻ của bạn.
            </p>
          </Section>

          <label className="flex items-center gap-2 px-1 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
              className="size-4 shrink-0 accent-brand"
            />
            <span>
              Tôi đồng ý với <span className="text-brand">Điều khoản sử dụng</span> và{' '}
              <span className="text-brand">Quy định đặt vé</span> của Galaxy Cinema.
            </span>
          </label>
          {termsError && !agreed && (
            <p role="alert" className="flex items-center gap-1.5 px-1 text-[11px] text-red-300">
              <CircleAlert size={12} className="shrink-0" />
              Bạn cần đồng ý với điều khoản trước khi thanh toán.
            </p>
          )}
        </div>

        {movie && showtime && (
          <div className="flex flex-col gap-4 lg:w-96 lg:shrink-0">
            <BookingSummary
              movie={movie}
              showtime={showtime}
              selected={seats}
              error={error}
              submitting={paying}
              onSubmit={pay}
              step={3}
              discount={discount}
              discountTitle={checkout?.promotionTitle}
              submitLabel={`Thanh toán bằng ${methodName(method)}`}
              submittingLabel="Đang chuyển tới cổng thanh toán…"
              note="Chưa thanh toán thì chưa có vé. Hết giờ giữ ghế, ghế sẽ được nhả."
            />
            {hold && <HoldCountdown expiresAt={hold.expiresAt} onExpire={expire} />}
            <p className="text-center text-[11px] text-zinc-500">
              {movie.ageRating} • {AGE_NOTE[movie.ageRating]}
            </p>
          </div>
        )}
      </main>

      {paying && (
        <StatusDialog
          loading
          title="Đang xử lý thanh toán"
          message={`Đang chuyển tới ${methodName(method)}. Vui lòng không đóng hoặc tải lại trang.`}
          footer={checkout && `Tổng thanh toán: ${formatVnd(checkout.payableAmount)}`}
        />
      )}
      {dialog === 'failed' && (
        <StatusDialog
          title="Thanh toán không thành công"
          message={`${methodName(state?.paymentFailed)} từ chối giao dịch hoặc bạn đã hủy thanh toán. Vé chưa được đặt. Ghế ${seatLabels} vẫn được giữ đến hết giờ giữ ghế, bạn có thể thanh toán lại.`}
          footer="Tiền đã bị trừ nhưng chưa có vé? Gọi CSKH 1900 2224."
        >
          <button type="button" onClick={pay} className={PRIMARY_BUTTON}>
            Thanh toán lại
          </button>
          <button type="button" onClick={() => setDialog(null)} className={SECONDARY_BUTTON}>
            Về trang thanh toán
          </button>
        </StatusDialog>
      )}
      {dialog === 'expired' && (
        <StatusDialog
          title="Hết thời gian giữ ghế"
          message={`Bạn chưa thanh toán nên vé chưa được đặt và ${
            seatLabels ? `ghế ${seatLabels}` : 'các ghế đang giữ'
          } đã được nhả. Vui lòng chọn lại ghế.`}
        >
          <button
            type="button"
            onClick={() => navigate(backToSeats, { replace: true, state: { movie, showtime } })}
            className={PRIMARY_BUTTON}
          >
            Chọn lại ghế
          </button>
        </StatusDialog>
      )}
    </div>
  );
}
