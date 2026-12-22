import { useEffect, useRef, useState } from 'react';
import { canReceiveCash, transferOutcome, submitWithKey } from '../utils/counterPayment';
import { errorMessage } from '@/services/apiClient';
import { formatDate, formatTime, formatVnd } from '@/utils/format';
import { findCounterCustomer, payCounterCash, createCounterTransfer, getCounterTransfer, confirmCounterTransfer, checkoutCounter } from '../api/staffPosApi';

const newKey = () => crypto.randomUUID();
const pending = 'CHO_THANH_TOAN';
const terminal = ['THAT_BAI', 'CAN_DOI_SOAT'];

export default function StaffCounterPayment({ movie, showtime, date, seats, checkout, onBack, onComplete }) {
  const [summary, setSummary] = useState(checkout);
  const [page, setPage] = useState('METHOD');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [member, setMember] = useState('');
  const [cash, setCash] = useState('');
  const [promotion, setPromotion] = useState('');
  const [appliedPromotion, setAppliedPromotion] = useState('');
  const [transfer, setTransfer] = useState(null);
  const [transferReceived, setTransferReceived] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const keys = useRef({ cash: null, transfer: null });
  const done = useRef(false);
  const total = Number(summary.payableAmount);
  const received = Number(cash);
  const [now, setNow] = useState(() => Date.now());
  const expired = now >= new Date(summary.expiresAt).getTime();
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
    if (result?.id) { setName(result.fullName || ''); setMember('Đã tìm thấy khách: ' + result.fullName); }
    else { setName(''); setMember('Không tìm thấy khách hàng.'); }
  });
  const payCash = () => run(async () => {
    if (!canReceiveCash(cash, total) || (expired && !attempted)) return;
    setAttempted(true);
    const result = await submitWithKey(keys.current, 'cash', newKey, (key) => payCounterCash(showtime.id, { ...customer(), promotionCode: appliedPromotion || null, amountReceived: received }, key)).catch((err) => {
      if (err.response?.status >= 400 && err.response.status < 500) { keys.current.cash = null; setAttempted(false); }
      throw err;
    });
    finish({ ...result, paymentMethod: 'CASH', amountPaid: result.amountReceived });
  });
  const startTransfer = () => run(async () => {
    if (expired && !attempted) return;
    setAttempted(true);
    const result = await submitWithKey(keys.current, 'transfer', newKey, (key) => createCounterTransfer(showtime.id, appliedPromotion, key)).catch((err) => {
      if (err.response?.status >= 400 && err.response.status < 500) { keys.current.transfer = null; setAttempted(false); }
      throw err;
    });
    setPage('WAIT');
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
  return <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
    <section className="rounded-xl border border-[#e4e7ec] bg-white p-4 sm:p-6">
      {page === 'METHOD' && <>
        <h2 className="font-semibold">Thông tin khách hàng (Tùy chọn)</h2>
        <div className="mt-3 flex gap-2"><input aria-label="Số điện thoại" className="min-w-0 flex-1 rounded border p-2" disabled={busy} value={phone} onChange={(e) => { setPhone(e.target.value); setMember(''); setName(''); }} /><button disabled={busy || !phone.trim()} onClick={checkPhone}>Kiểm tra</button></div>
        {member && <p role="status">{member}</p>}
        <input aria-label="Tên khách" placeholder="Tên khách" className="mt-2 rounded border p-2" disabled={busy} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="mt-3 flex gap-2"><input aria-label="Mã khuyến mãi" placeholder="Mã khuyến mãi" className="rounded border p-2" value={promotion} onChange={(e) => setPromotion(e.target.value)} /><button disabled={busy} onClick={applyPromotion}>Áp dụng</button></div>
        <h2 className="mt-5 font-semibold">Phương thức thanh toán</h2>
        <div className="mt-3 flex flex-wrap gap-3">{['CASH', 'TRANSFER'].map((m) => <button key={m} disabled={busy || expired} onClick={() => setPage(m)} className="rounded-lg border p-3">{m === 'CASH' ? 'Tiền mặt tại quầy' : 'Chuyển khoản VietQR'}</button>)}</div>
        <button disabled={busy} className="mt-5" onClick={onBack}>Quay lại chọn ghế</button>
      </>}
      {page === 'CASH' && <>
        <h2 className="font-semibold">Thanh toán tiền mặt</h2>
        <label className="mt-3 block">Số tiền khách đưa<input type="number" min="0" disabled={attempted} value={cash} onChange={(e) => setCash(e.target.value)} className="ml-2 rounded border p-2" /></label>
        <p className="mt-3">{received < total ? 'Khách đưa chưa đủ ' + formatVnd(total - received) : 'Tiền thối lại ' + formatVnd(received - total)}</p>
        <button disabled={busy || (expired && !attempted) || !canReceiveCash(cash, total)} onClick={payCash} className="mt-3 rounded bg-red-600 p-3 text-white disabled:opacity-50">Xác nhận đã thu tiền</button>
        <button disabled={busy || attempted} className="ml-3" onClick={() => setPage('METHOD')}>Quay lại</button>
      </>}
      {page === 'TRANSFER' && <>
        <h2 className="font-semibold">Tạo giao dịch chuyển khoản</h2>
        <button disabled={busy || (expired && !attempted)} className="mt-3 rounded bg-red-600 p-3 text-white disabled:opacity-50" onClick={startTransfer}>{attempted ? 'Thử lại giao dịch' : 'Tạo QR'}</button>
        <button disabled={busy || attempted} className="ml-3" onClick={() => setPage('METHOD')}>Quay lại</button>
      </>}
      {page === 'WAIT' && transfer && <>
        <h2 className="font-semibold">Chờ xác nhận chuyển khoản</h2>
        {transfer.qrUrl && <img src={transfer.qrUrl} alt="QR chuyển khoản" className="mt-3 h-48 w-48 object-contain" />}
        <p>Số tiền {formatVnd(transfer.amount)}</p><p>Mã tham chiếu {transfer.reference}</p><p>Hết hạn {new Date(transfer.expiresAt).toLocaleString('vi-VN')}</p>
        <p>Trạng thái {transfer.status}</p>
        {(transfer.status === pending || transfer.status === 'THAT_BAI') && <label className="mt-3 block">Số tiền thực nhận<input type="number" min="1" value={transferReceived} onChange={(e) => setTransferReceived(e.target.value)} className="ml-2 rounded border p-2" /></label>}
        {(transfer.status === pending || transfer.status === 'THAT_BAI') && <button disabled={busy || !Number.isSafeInteger(Number(transferReceived)) || Number(transferReceived) <= 0} onClick={confirm} className="mt-3 rounded bg-red-600 p-3 text-white">Xác nhận đã nhận chuyển khoản</button>}
        {transfer.status === 'THAT_BAI' && <p className="text-amber-700">Giao dịch đã hết hạn. Chỉ xác nhận nếu đã kiểm tra tiền thực nhận để chuyển đối soát.</p>}
        {terminal.includes(transfer.status) && <button onClick={onBack}>Quay lại chọn ghế</button>}
      </>}
      {expired && page !== 'WAIT' && <p role="alert" className="text-red-600">Lượt giữ ghế đã hết hạn. Quay lại chọn ghế.</p>}
      {error && <p role="alert" className="mt-3 text-red-600">{error}</p>}
    </section>
    <aside className="rounded-xl border bg-white p-4">
      <h2 className="font-semibold">Đơn bán tại quầy</h2>
      <p className="mt-3">{movie.title}</p>
      <p>{formatDate(new Date(date + 'T12:00:00'))} · {formatTime(showtime.startTime)}</p>
      <p>Ghế {seats.map((s) => s.label).join(', ')}</p>
      <p>Tạm tính {formatVnd(summary.totalAmount)}</p><p>Giảm giá {formatVnd(summary.discountAmount)}</p>
      <strong>Tổng thanh toán {formatVnd(total)}</strong>
    </aside>
  </div>;
}
