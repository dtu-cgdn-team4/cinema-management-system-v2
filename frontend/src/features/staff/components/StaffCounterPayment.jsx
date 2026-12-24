import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Banknote, Clock3, QrCode } from 'lucide-react';
import {
  buildCashChips,
  canReceiveCash,
  formatCountdown,
  getCashState,
  submitWithKey,
  transferOutcome,
} from '../utils/counterPayment';
import { errorMessage } from '@/services/apiClient';
import { formatDate, formatTime, formatVnd } from '@/utils/format';
import {
  checkoutCounter,
  confirmCounterTransfer,
  createCounterTransfer,
  findCounterCustomer,
  getCounterTransfer,
  payCounterCash,
} from '../api/staffPosApi';

const newKey = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
const pending = 'CHO_THANH_TOAN';
const terminal = ['THAT_BAI', 'CAN_DOI_SOAT'];

const formatSeatList = (seats) =>
  seats.map((seat) => (seat.type === 'VIP' ? `${seat.label} (VIP)` : seat.label)).join(', ');

function CashPaymentBlock({ cash, setCash, total, cashState, attempted }) {
  const chips = useMemo(() => buildCashChips(total), [total]);
  const isShort = cashState.status === 'short';
  const isEnough = cashState.status === 'enough';

  return (
    <div className="space-y-4">
      {isShort && (
        <div role="alert" className="flex items-start gap-3 rounded-[10px] border border-[#fecdd3] bg-[#fff1f2] p-3.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ea384d]" />
          <div>
            <p className="text-[15px] font-semibold text-[#ea384d]">Số tiền khách đưa chưa đủ</p>
            <p className="mt-0.5 text-[13px] text-[#181d27]">
              {cashState.received === null
                ? 'Vui lòng nhập số tiền nguyên dương hợp lệ.'
                : `Còn thiếu ${formatVnd(cashState.shortfall)} so với tổng đơn hàng. Vui lòng thu đủ trước khi xác nhận xuất vé.`}
            </p>
          </div>
        </div>
      )}

      <div>
        <label className="block text-[13px] font-semibold text-[#202631]">
          Số tiền khách đưa (VNĐ)
          <input
            type="number"
            min="0"
            disabled={attempted}
            value={cash}
            onChange={(e) => setCash(e.target.value)}
            placeholder="Nhập số tiền khách đưa..."
            className={`mt-2 h-11 w-full rounded-[10px] border px-3.5 text-[16px] font-semibold focus:outline-none disabled:bg-[#f9fafb] ${
              isShort
                ? 'border-[#ea384d] text-[#ea384d] focus:border-[#ea384d]'
                : 'border-[#e4e7ec] text-[#202631] focus:border-[#ea384d]'
            }`}
          />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((amount, index) => {
            const active = cash !== '' && Number(cash) === amount;
            return (
              <button
                key={amount}
                type="button"
                disabled={attempted}
                onClick={() => setCash(String(amount))}
                className={`rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#ea384d] bg-[#fff1f2] text-[#ea384d]'
                    : 'border-[#e4e7ec] bg-white text-[#202631] hover:border-[#fecdd3]'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {index === 0 ? `Đủ ${formatVnd(amount)}` : formatVnd(amount)}
              </button>
            );
          })}
        </div>
      </div>

      {isShort && cashState.received !== null && (
        <div className="rounded-[12px] border border-[#e4e7ec] bg-[#f5f6f8] p-[18px]">
          <p className="text-[15px] font-semibold text-[#202631]">Đối chiếu số tiền</p>
          <div className="mt-2.5 divide-y divide-[#e4e7ec] text-[13px]">
            <p className="flex justify-between gap-3 py-2 first:pt-0">
              <span className="text-[#667085]">Tổng tiền cần thu</span>
              <b className="font-semibold text-[#202631]">{formatVnd(total)}</b>
            </p>
            <p className="flex justify-between gap-3 py-2">
              <span className="text-[#667085]">Tiền khách đưa</span>
              <b className="font-semibold text-[#ea384d]">{formatVnd(cashState.received)}</b>
            </p>
            <p className="flex justify-between gap-3 py-2 last:pb-0">
              <span className="text-[#667085]">Số tiền còn thiếu</span>
              <b className="text-[18px] font-semibold text-[#ea384d]">{formatVnd(cashState.shortfall)}</b>
            </p>
          </div>
        </div>
      )}

      {isEnough && (
        <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[#abefc6] bg-[#ecfdf3] px-4 py-3.5 text-[#13834a]">
          <span className="text-[15px] font-semibold">Tiền thối lại cho khách</span>
          <strong className="text-[22px] font-semibold">{formatVnd(cashState.change)}</strong>
        </div>
      )}
    </div>
  );
}

export default function StaffCounterPayment({
  movie,
  showtime,
  date,
  seats,
  checkout,
  onBack,
  onComplete,
  onHeaderChange,
}) {
  const [summary, setSummary] = useState(checkout);
  const [page, setPage] = useState('METHOD');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [member, setMember] = useState('');
  const [memberFound, setMemberFound] = useState(false);
  const [cash, setCash] = useState('');
  const [promotion, setPromotion] = useState('');
  const [appliedPromotion, setAppliedPromotion] = useState('');
  const [transfer, setTransfer] = useState(null);
  const [transferReceived, setTransferReceived] = useState('');
  const [cashAttempted, setCashAttempted] = useState(false);
  const [transferAttempted, setTransferAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const keys = useRef({ cash: null, transfer: null });
  const done = useRef(false);
  const total = Number(summary.payableAmount);
  const received = Number(cash);
  const cashState = useMemo(() => getCashState(cash, total), [cash, total]);
  const [now, setNow] = useState(() => Date.now());
  const expired = now >= new Date(summary.expiresAt).getTime();
  const roomName = showtime?.room?.name || showtime?.roomName || 'Phòng chiếu';

  useEffect(() => {
    if (!onHeaderChange) return;
    if (page === 'CASH') {
      onHeaderChange(
        cashState.status === 'short'
          ? {
              title: 'Thanh toán tiền mặt – Chưa đủ tiền',
              subtitle: 'Số tiền khách đưa chưa đủ để hoàn tất thanh toán vé.',
              breadcrumb: 'Thanh toán tiền mặt',
            }
          : {
              title: 'Thanh toán tiền mặt tại quầy',
              subtitle: 'Nhập số tiền khách đưa và xác nhận hoàn tất giao dịch.',
              breadcrumb: 'Thanh toán tiền mặt',
            },
      );
      return;
    }
    if (page === 'TRANSFER') {
      onHeaderChange({
        title: 'Chuyển khoản QR tại quầy',
        subtitle: 'Khách quét mã VietQR để chuyển khoản đúng số tiền và nội dung đơn hàng.',
        breadcrumb: 'Chuyển khoản QR',
      });
      return;
    }
    if (page === 'WAIT') {
      onHeaderChange({
        title: 'Chờ xác nhận chuyển khoản',
        subtitle: 'Hệ thống đang kiểm tra giao dịch. Chỉ xuất vé khi nhận đủ tiền.',
        breadcrumb: 'Chờ xác nhận',
      });
      return;
    }
    onHeaderChange({
      title: 'Thanh toán tại quầy',
      subtitle: 'Kiểm tra thông tin vé, chọn phương thức và xác nhận thu tiền.',
      breadcrumb: 'Thanh toán tại quầy',
    });
  }, [page, cashState.status, onHeaderChange]);

  const run = async (fn) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { await fn(); } catch (err) { setError(errorMessage(err)); }
    finally { lock.current = false; setBusy(false); }
  };
  const finish = (booking) => {
    if (done.current) return;
    done.current = true;
    onComplete(booking);
  };
  const updateTransfer = (result) => {
    setTransfer(result);
    if (transferOutcome(result.status) === 'complete') finish({ ...result, paymentMethod: 'TRANSFER', totalAmount: summary.totalAmount, discountAmount: summary.totalAmount - result.amount, amountDue: result.amount });
    else if (terminal.includes(result.status)) setError(result.status === 'CAN_DOI_SOAT' ? 'Giao dịch cần đối soát.' : 'Giao dịch đã thất bại hoặc hết hạn.');
  };
  useEffect(() => {
    if (page !== 'WAIT' || transfer?.status !== pending) return undefined;
    let alive = true;
    const timer = setInterval(async () => {
      if (lock.current) return;
      try {
        const result = await getCounterTransfer(transfer.reference);
        if (alive && !lock.current) updateTransfer(result);
      } catch (err) { if (alive) setError(errorMessage(err)); }
    }, 4000);
    return () => { alive = false; clearInterval(timer); };
  // Poll only the active pending reference.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, transfer?.reference, transfer?.status]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const customer = () => ({ customerPhone: phone.trim() || null, customerName: name.trim() || null });
  const checkPhone = () => run(async () => {
    const result = await findCounterCustomer(phone.trim());
    if (result?.id) {
      setName(result.fullName || '');
      setMember('Đã tìm thấy khách: ' + result.fullName);
      setMemberFound(true);
    } else {
      setName('');
      setMember('Không tìm thấy khách hàng.');
      setMemberFound(false);
    }
  });
  const payCash = () => run(async () => {
    if (!canReceiveCash(cash, total) || (expired && !cashAttempted)) return;
    setCashAttempted(true);
    const result = await submitWithKey(keys.current, 'cash', newKey, (key) => payCounterCash(showtime.id, { ...customer(), promotionCode: appliedPromotion || null, amountReceived: received }, key)).catch((err) => {
      if (err.response?.status >= 400 && err.response.status < 500) { keys.current.cash = null; setCashAttempted(false); }
      throw err;
    });
    finish({ ...result, paymentMethod: 'CASH', amountPaid: result.amountReceived });
  });
  const startTransfer = () => run(async () => {
    if (expired && !transferAttempted) return;
    setTransferAttempted(true);
    const result = await submitWithKey(keys.current, 'transfer', newKey, (key) => createCounterTransfer(showtime.id, appliedPromotion, key)).catch((err) => {
      if (err.response?.status >= 400 && err.response.status < 500) { keys.current.transfer = null; setTransferAttempted(false); }
      throw err;
    });
    updateTransfer(result);
  });
  const openTransfer = () => {
    setError('');
    setPage('TRANSFER');
    if (!transfer) startTransfer();
  };
  const checkTransferStatus = () => run(async () => {
    if (!transfer?.reference) return;
    const result = await getCounterTransfer(transfer.reference);
    setPage('WAIT');
    updateTransfer(result);
  });
  const refreshTransferStatus = () => run(async () => {
    if (!transfer?.reference) return;
    const result = await getCounterTransfer(transfer.reference);
    updateTransfer(result);
  });
  const confirm = () => run(async () => {
    const result = await confirmCounterTransfer(transfer.reference, { amountReceived: Number(transferReceived), ...customer() });
    updateTransfer(result);
  });
  const applyPromotion = () => run(async () => {
    setSummary(await checkoutCounter(showtime.id, promotion.trim()));
    setAppliedPromotion(promotion.trim());
  });

  const goTo = (nextPage) => {
    setError('');
    setPage(nextPage);
  };

  const isWaitView = page === 'WAIT';
  const isTransferOrWait = page === 'TRANSFER' || isWaitView;
  const pendingTransferNotice = transfer?.status === pending && (page === 'METHOD' || page === 'CASH') && (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-xs text-[#b45309]">
      <span>Đã tạo mã QR <b>{transfer.reference}</b> đang chờ — chỉ thu tiền mặt khi chắc chắn khách chưa chuyển khoản.</span>
      <button
        type="button"
        disabled={busy}
        onClick={openTransfer}
        className="font-semibold underline hover:text-[#92400e]"
      >
        Mở lại mã QR
      </button>
    </div>
  );

  return (
    <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0 rounded-[12px] border border-[#e4e7ec] bg-white p-5 sm:p-6">
        {page === 'METHOD' && (
          <>
            <h2 className="text-[15px] font-semibold text-[#202631]">Thông tin khách hàng (Tùy chọn)</h2>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                aria-label="Số điện thoại"
                placeholder="Nhập số điện thoại thành viên..."
                className="h-10 min-w-0 rounded-lg border border-[#e4e7ec] px-3 text-[13px] text-[#202631] placeholder:text-[#98a2b3] focus:border-[#ea384d] focus:outline-none sm:flex-1"
                disabled={busy}
                value={phone}
                onChange={(e) => { setPhone(e.target.value); setMember(''); setMemberFound(false); setName(''); }}
              />
              <button
                type="button"
                disabled={busy || !phone.trim()}
                onClick={checkPhone}
                className="h-10 shrink-0 rounded-lg border border-[#e4e7ec] bg-[#eef0f3] px-4 text-[13px] font-semibold text-[#181d27] transition hover:bg-[#e4e7ec] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Kiểm tra
              </button>
            </div>
            {member && (
              <p role="status" className={`mt-2 text-xs font-medium ${memberFound ? 'text-[#13834a]' : 'text-[#667085]'}`}>
                {member}
              </p>
            )}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input
                aria-label="Tên khách"
                placeholder="Tên khách (tùy chọn)"
                className="h-10 w-full rounded-lg border border-[#e4e7ec] px-3 text-[13px] text-[#202631] placeholder:text-[#98a2b3] focus:border-[#ea384d] focus:outline-none"
                disabled={busy}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <div className="flex gap-2">
                <input
                  aria-label="Mã khuyến mãi"
                  placeholder="Mã khuyến mãi"
                  className="h-10 min-w-0 flex-1 rounded-lg border border-[#e4e7ec] px-3 text-[13px] text-[#202631] placeholder:text-[#98a2b3] focus:border-[#ea384d] focus:outline-none"
                  disabled={busy}
                  value={promotion}
                  onChange={(e) => setPromotion(e.target.value)}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={applyPromotion}
                  className="h-10 shrink-0 rounded-lg border border-[#e4e7ec] bg-[#eef0f3] px-4 text-[13px] font-semibold text-[#181d27] transition hover:bg-[#e4e7ec] disabled:opacity-50"
                >
                  Áp dụng
                </button>
              </div>
            </div>

            <hr className="my-5 border-[#e4e7ec]" />

            <h2 className="text-[15px] font-semibold text-[#202631]">Phương thức thanh toán</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy || expired}
                onClick={() => goTo('CASH')}
                className="flex items-start gap-3 rounded-[10px] border-[1.5px] border-[#ea384d] bg-[#fff1f2] p-3.5 text-left transition hover:brightness-98 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#ea384d] text-white">
                  <Banknote className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[14px] font-semibold text-[#ea384d]">Tiền mặt tại quầy</span>
                  <span className="mt-0.5 block text-xs text-[#667085]">Thu trực tiếp &amp; tính tiền thối</span>
                </span>
              </button>
              <button
                type="button"
                disabled={busy || expired}
                onClick={openTransfer}
                className="flex items-start gap-3 rounded-[10px] border border-[#e4e7ec] bg-white p-3.5 text-left transition hover:border-[#fecdd3] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f5f6f8] text-[#202631]">
                  <QrCode className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[14px] font-semibold text-[#202631]">Chuyển khoản VietQR</span>
                  <span className="mt-0.5 block text-xs text-[#667085]">Quét mã QR xác nhận tự động</span>
                </span>
              </button>
            </div>

            {pendingTransferNotice}

            <div className="mt-5">
              <CashPaymentBlock
                cash={cash}
                setCash={setCash}
                total={total}
                cashState={cashState}
                attempted={cashAttempted}
              />
            </div>

            <div className="mt-6 flex flex-col-reverse justify-between gap-3 sm:flex-row">
              <button
                type="button"
                disabled={busy || cashAttempted}
                onClick={onBack}
                className="min-w-[150px] rounded-[10px] border border-[#e4e7ec] bg-[#eef0f3] px-5 py-3 text-[14px] font-semibold text-[#181d27] transition hover:bg-[#e4e7ec] disabled:opacity-50"
              >
                Quay lại chọn ghế
              </button>
              <button
                type="button"
                disabled={busy || (expired && !cashAttempted) || !canReceiveCash(cash, total)}
                onClick={payCash}
                className="min-w-[200px] rounded-[10px] bg-[#ea384d] px-6 py-3 text-[14px] font-semibold text-white transition hover:bg-[#d92d42] disabled:cursor-not-allowed disabled:bg-[#d0d5dd] disabled:text-[#667085]"
              >
                Xác nhận đã thu tiền
              </button>
            </div>
          </>
        )}

        {page === 'CASH' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[18px] font-semibold text-[#202631]">Thanh toán tiền mặt tại quầy</h2>
              {cashState.status === 'short' ? (
                <span className="rounded-full border border-[#fecdd3] bg-[#fff1f2] px-3 py-1 text-xs font-semibold text-[#ea384d]">
                  • {cashState.received === null ? 'Số tiền chưa hợp lệ' : `Thiếu ${formatVnd(cashState.shortfall)}`}
                </span>
              ) : (
                <span className="rounded-full border border-[#bfdbfe] bg-[#eff6ff] px-3 py-1 text-xs font-semibold text-[#1d4ed8]">
                  • Tiền mặt
                </span>
              )}
            </div>

            {pendingTransferNotice}

            <div className="mt-5">
              <CashPaymentBlock
                cash={cash}
                setCash={setCash}
                total={total}
                cashState={cashState}
                attempted={cashAttempted}
              />
            </div>

            <div className="mt-6 flex flex-col-reverse justify-between gap-3 sm:flex-row">
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy || cashAttempted}
                  onClick={() => goTo('METHOD')}
                  className="min-w-[120px] rounded-[10px] border border-[#e4e7ec] bg-[#eef0f3] px-5 py-3 text-[14px] font-semibold text-[#181d27] transition hover:bg-[#e4e7ec] disabled:opacity-50"
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  disabled={busy || cashAttempted}
                  onClick={openTransfer}
                  className="rounded-[10px] border border-[#e4e7ec] bg-[#eef0f3] px-5 py-3 text-[14px] font-semibold text-[#181d27] transition hover:bg-[#e4e7ec] disabled:opacity-50"
                >
                  Đổi sang QR
                </button>
              </div>
              <button
                type="button"
                disabled={busy || (expired && !cashAttempted) || !canReceiveCash(cash, total)}
                onClick={payCash}
                className="min-w-[200px] rounded-[10px] bg-[#ea384d] px-6 py-3 text-[14px] font-semibold text-white transition hover:bg-[#d92d42] disabled:cursor-not-allowed disabled:bg-[#d0d5dd] disabled:text-[#667085]"
              >
                Xác nhận thu tiền
              </button>
            </div>
          </>
        )}

        {isTransferOrWait && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-semibold text-[#202631]">
                  {isWaitView ? 'Chờ xác nhận chuyển khoản' : 'Chuyển khoản QR tại quầy'}
                </h2>
                <p className="mt-1 text-[13px] text-[#667085]">
                  {transfer
                    ? `Đơn hàng ${transfer.reference} • Tổng tiền ${formatVnd(transfer.amount)}`
                    : `Tổng tiền ${formatVnd(total)}`}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#fde68a] bg-[#fffbeb] px-3 py-1 text-xs font-semibold text-[#b45309]">
                <Clock3 className="h-3.5 w-3.5" />
                {isWaitView ? 'Đang đối soát' : `Còn lại ${formatCountdown(transfer?.expiresAt ?? summary.expiresAt, now)}`}
              </span>
            </div>

            <div className="mt-4 rounded-[10px] border border-[#fde68a] bg-[#fffbeb] p-3.5 text-[#b45309]">
              <p className="text-[13px] font-semibold">
                {isWaitView ? 'Đang chờ hệ thống xác nhận giao dịch' : 'Chờ khách hàng quét mã chuyển khoản'}
              </p>
              <p className="mt-0.5 text-xs">
                {isWaitView
                  ? 'Vui lòng giữ màn hình và không in vé cho đến khi trạng thái chuyển sang Thành công.'
                  : 'Mở ứng dụng ngân hàng, quét mã QR bên dưới để thanh toán nhanh.'}
              </p>
            </div>

            <div className="mt-4 flex flex-col gap-5 rounded-[12px] border border-[#e4e7ec] bg-[#f5f6f8] p-4 md:flex-row">
              <div className="w-full shrink-0 rounded-[12px] border border-[#e4e7ec] bg-white p-3.5 text-center md:w-[208px]">
                <p className="text-[12px] font-semibold text-[#ea384d]">VietQR • Napas 247</p>
                {transfer?.qrUrl ? (
                  <img
                    src={transfer.qrUrl}
                    alt="QR chuyển khoản"
                    className="mx-auto mt-2.5 h-[168px] w-[168px] rounded-lg object-contain"
                  />
                ) : (
                  <div className="mx-auto mt-2.5 flex min-h-[168px] flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-[#d0d5dd] bg-[#f9fafb] p-3">
                    <QrCode className="h-8 w-8 text-[#98a2b3]" />
                    <p className="text-xs text-[#667085]">{busy ? 'Đang tạo mã chuyển khoản...' : 'Mã QR sẽ hiển thị tự động sau khi khởi tạo thanh toán.'}</p>
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2.5 text-[13px]">
                <h3 className="text-[14px] font-semibold text-[#202631]">Thông tin chuyển khoản tại quầy</h3>
                <div className="divide-y divide-[#e4e7ec]">
                  {transfer?.bank && (
                    <p className="flex items-center justify-between gap-3 py-2 first:pt-0">
                      <span className="text-[#667085]">Ngân hàng</span>
                      <b className="font-semibold text-[#202631]">{transfer.bank}</b>
                    </p>
                  )}
                  {transfer?.account && (
                    <p className="flex items-center justify-between gap-3 py-2 first:pt-0">
                      <span className="text-[#667085]">Số tài khoản</span>
                      <b className="font-semibold text-[#202631]">{transfer.account}</b>
                    </p>
                  )}
                  {transfer?.accountName && (
                    <p className="flex items-center justify-between gap-3 py-2 first:pt-0">
                      <span className="text-[#667085]">Chủ tài khoản</span>
                      <b className="font-semibold text-[#202631]">{transfer.accountName}</b>
                    </p>
                  )}
                  <p className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                    <span className="text-[#667085]">Số tiền thanh toán</span>
                    <b className="text-[18px] font-semibold text-[#ea384d]">{formatVnd(transfer?.amount ?? total)}</b>
                  </p>
                  {transfer?.reference && (
                    <p className="flex items-center justify-between gap-3 py-2 last:pb-0">
                      <span className="text-[#667085]">Nội dung chuyển khoản</span>
                      <b className="break-all text-right font-semibold text-[#202631]">{transfer.reference}</b>
                    </p>
                  )}
                </div>
                <p className="pt-1 text-[12px] text-[#667085]">
                  {isWaitView
                    ? 'Hệ thống đang tự động đối soát giao dịch ngân hàng. Vui lòng không in vé trước khi có xác nhận.'
                    : 'Khách hàng vui lòng chuyển đúng số tiền và nội dung để hệ thống tự động đối soát.'}
                </p>
              </div>
            </div>

            {isWaitView ? (
              <div className="mt-5 flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => (terminal.includes(transfer?.status) ? onBack() : goTo('TRANSFER'))}
                  className="min-w-[120px] rounded-[10px] border border-[#e4e7ec] bg-[#eef0f3] px-5 py-3 text-[14px] font-semibold text-[#181d27] transition hover:bg-[#e4e7ec] disabled:opacity-50"
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  disabled={busy || !transfer?.reference}
                  onClick={refreshTransferStatus}
                  className="min-w-[190px] rounded-[10px] bg-[#ea384d] px-6 py-3 text-[14px] font-semibold text-white transition hover:bg-[#d92d42] disabled:opacity-50"
                >
                  Làm mới trạng thái
                </button>
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => goTo('METHOD')}
                  className="rounded-[10px] border border-[#e4e7ec] bg-[#eef0f3] px-5 py-3 text-[14px] font-semibold text-[#181d27] transition hover:bg-[#e4e7ec] disabled:opacity-50"
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => goTo('CASH')}
                  className="rounded-[10px] border border-[#e4e7ec] bg-[#eef0f3] px-5 py-3 text-[14px] font-semibold text-[#181d27] transition hover:bg-[#e4e7ec] disabled:opacity-50"
                >
                  Đổi phương thức
                </button>
                {transfer ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={checkTransferStatus}
                    className="min-w-[190px] rounded-[10px] bg-[#ea384d] px-6 py-3 text-[14px] font-semibold text-white transition hover:bg-[#d92d42] disabled:opacity-50"
                  >
                    Kiểm tra giao dịch
                  </button>
                ) : error ? (
                  <button
                    type="button"
                    disabled={busy || (expired && !transferAttempted)}
                    onClick={startTransfer}
                    className="min-w-[190px] rounded-[10px] bg-[#ea384d] px-6 py-3 text-[14px] font-semibold text-white transition hover:bg-[#d92d42] disabled:cursor-not-allowed disabled:bg-[#d0d5dd] disabled:text-[#667085]"
                  >
                    Thử tạo lại mã QR
                  </button>
                ) : null}
              </div>
            )}

            {isWaitView && transfer && (transfer.status === pending || transfer.status === 'THAT_BAI') && (
              <div className="mt-5 rounded-[12px] border border-[#e4e7ec] bg-[#f9fafb] p-4">
                <p className="text-[13px] font-semibold text-[#202631]">Xác nhận thủ công tại quầy</p>
                <p className="mt-0.5 text-xs text-[#667085]">
                  Chỉ nhập số tiền thực nhận khi nhân viên đã kiểm tra sao kê ngân hàng nhận đủ tiền.
                </p>
                {transfer.status === 'THAT_BAI' && (
                  <p className="mt-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-xs font-medium text-[#b45309]">
                    Giao dịch đã hết hạn. Chỉ xác nhận nếu đã kiểm tra tiền thực nhận để chuyển đối soát.
                  </p>
                )}
                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                  <label className="min-w-0 text-xs font-semibold text-[#202631] sm:flex-1">
                    Số tiền thực nhận (VNĐ)
                    <input
                      type="number"
                      min="1"
                      value={transferReceived}
                      onChange={(e) => setTransferReceived(e.target.value)}
                      placeholder="Nhập số tiền thực nhận..."
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#e4e7ec] bg-white px-3 text-[13px] font-normal text-[#202631] focus:border-[#ea384d] focus:outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy || !Number.isSafeInteger(Number(transferReceived)) || Number(transferReceived) <= 0}
                    onClick={confirm}
                    className="h-10 shrink-0 rounded-lg bg-[#ea384d] px-5 text-[13px] font-semibold text-white transition hover:bg-[#d92d42] disabled:cursor-not-allowed disabled:bg-[#d0d5dd] disabled:text-[#667085]"
                  >
                    Xác nhận đã nhận chuyển khoản
                  </button>
                </div>
              </div>
            )}

            {isWaitView && transfer?.status === 'CAN_DOI_SOAT' && (
              <p role="alert" className="mt-4 rounded-[10px] border border-[#fde68a] bg-[#fffbeb] p-3.5 text-xs font-medium text-[#b45309]">
                Giao dịch đang ở trạng thái cần đối soát. Vui lòng không in vé và báo quản lý kiểm tra sao kê.
              </p>
            )}
          </>
        )}

        {expired && page !== 'WAIT' && (
          <p role="alert" className="mt-4 rounded-[10px] border border-[#fecdd3] bg-[#fff1f2] p-3.5 text-xs font-medium text-[#ea384d]">
            Lượt giữ ghế đã hết hạn. Quay lại chọn ghế.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-[10px] border border-[#fecdd3] bg-[#fff1f2] p-3.5 text-xs font-medium text-[#ea384d]">
            {error}
          </p>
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
          <p className="mt-1 text-[12px] text-[#667085]">
            {formatDate(new Date(`${date}T12:00:00`))} • {formatTime(showtime.startTime)} • {roomName}
          </p>
        </div>
        <div className="mt-4 space-y-2.5 text-[13px]">
          <p className="flex justify-between gap-3">
            <span className="shrink-0 text-[#667085]">Ghế đã chọn</span>
            <b className="text-right font-semibold text-[#ea384d]">{formatSeatList(seats)}</b>
          </p>
          <p className="flex justify-between gap-3">
            <span className="text-[#667085]">Số lượng</span>
            <b>{seats.length} vé</b>
          </p>
          <p className="flex justify-between gap-3">
            <span className="text-[#667085]">Tạm tính</span>
            <b>{formatVnd(summary.totalAmount)}</b>
          </p>
          <p className="flex justify-between gap-3">
            <span className="text-[#667085]">Giảm giá</span>
            <b>{formatVnd(summary.discountAmount)}</b>
          </p>
          {!expired && (
            <p className="flex justify-between gap-3">
              <span className="text-[#667085]">Giữ ghế còn</span>
              <b className="font-semibold text-[#b45309]">{formatCountdown(summary.expiresAt, now)}</b>
            </p>
          )}
        </div>
        <hr className="my-4 border-[#e4e7ec]" />
        <div className="flex items-center justify-between gap-3">
          <span className="text-[14px] font-semibold text-[#202631]">Tổng thanh toán</span>
          <strong className="text-[18px] font-semibold text-[#ea384d]">{formatVnd(total)}</strong>
        </div>
      </aside>
    </div>
  );
}
