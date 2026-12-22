import { useMemo, useState } from 'react';
import { ArrowLeft, CircleDollarSign, Smartphone } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { formatDate, formatTime, formatVnd } from '@/utils/format';
import { createStaffCounterBooking } from '../api/staffPosApi';

const CASH_OPTIONS = [200000, 300000, 500000];

export default function StaffCounterPayment({ movie, showtime, date, seats, onBack, onComplete }) {
  const [page, setPage] = useState('METHOD');
  const [method, setMethod] = useState('CASH');
  const [customerPhone, setCustomerPhone] = useState('');
  const [cashGiven, setCashGiven] = useState('200000');
  const [checkingPhone, setCheckingPhone] = useState(false);
  const [memberMessage, setMemberMessage] = useState('');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const total = useMemo(() => seats.reduce((sum, seat) => sum + Number(seat.price || 0), 0), [seats]);
  const received = Number(cashGiven) || 0;
  const change = Math.max(0, received - total);

  const checkPhone = () => {
    setCheckingPhone(true);
    setMemberMessage('');
    window.setTimeout(() => {
      setCheckingPhone(false);
      setMemberMessage(customerPhone.trim() ? 'Không tìm thấy thành viên. Có thể tiếp tục bán vé khách lẻ.' : 'Nhập số điện thoại thành viên để kiểm tra.');
    }, 300);
  };

  const openPaymentPage = (nextPage) => {
    setMethod(nextPage);
    setPage(nextPage);
    setError('');
  };

  const confirmPayment = async () => {
    setPaying(true);
    setError('');
    try {
      const booking = await createStaffCounterBooking({ movie, showtime, seats, customerPhone: customerPhone.trim(), paymentMethod: method, amountPaid: method === 'CASH' ? received : total });
      onComplete(booking);
    } catch (err) {
      setError(err?.message || 'Không thể hoàn tất thanh toán.');
    } finally {
      setPaying(false);
    }
  };

  const paymentTitle = page === 'CASH' ? 'Thanh toán tiền mặt' : page === 'TRANSFER' ? 'Thanh toán chuyển khoản VietQR' : 'Phương thức thanh toán';

  return (
    <div className="mt-5">
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-xl border border-[#e4e7ec] bg-white p-4 sm:p-6">
          {page === 'METHOD' ? <>
            <h2 className="text-[15px] font-semibold">Thông tin khách hàng (Tùy chọn)</h2>
            <div className="mt-3 flex gap-2">
              <input value={customerPhone} onChange={(event) => { setCustomerPhone(event.target.value); setMemberMessage(''); }} inputMode="tel" placeholder="Nhập số điện thoại để tích điểm thành viên..." className="h-10 min-w-0 flex-1 rounded-lg border border-[#e4e7ec] px-3 text-xs outline-none focus:border-red-400" />
              <button type="button" disabled={checkingPhone} onClick={checkPhone} className="rounded-lg bg-[#eef0f3] px-4 text-xs font-semibold hover:bg-slate-200 disabled:opacity-60">{checkingPhone ? 'Đang kiểm tra...' : 'Kiểm tra'}</button>
            </div>
            {memberMessage && <p role="status" className="mt-2 text-[11px] text-[#667085]">{memberMessage}</p>}
            <hr className="my-4 border-[#e4e7ec]" />
            <h2 className="text-[15px] font-semibold">Phương thức thanh toán</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button type="button" onClick={() => openPaymentPage('CASH')} className="rounded-[10px] border border-[#e4e7ec] bg-white p-3.5 text-left transition hover:border-[#ea384d] hover:bg-[#fff1f2]"><span className="block text-sm font-semibold text-[#181d27]">Tiền mặt tại quầy</span><span className="mt-1 block text-xs text-[#667085]">Thu trực tiếp và tính tiền thối</span></button>
              <button type="button" onClick={() => openPaymentPage('TRANSFER')} className="rounded-[10px] border border-[#e4e7ec] bg-white p-3.5 text-left transition hover:border-[#ea384d] hover:bg-[#fff1f2]"><span className="block text-sm font-semibold text-[#181d27]">Chuyển khoản VietQR</span><span className="mt-1 block text-xs text-[#667085]">Quét mã QR để xác nhận</span></button>
            </div>
            <div className="mt-5 flex justify-start border-t border-[#e4e7ec] pt-4"><button type="button" onClick={onBack} className="inline-flex items-center gap-1 rounded-[10px] border border-[#e4e7ec] bg-[#eef0f3] px-5 py-2.5 text-sm font-semibold hover:bg-slate-200"><ArrowLeft size={15} /> Quay lại chọn ghế</button></div>
          </> : <>
            <button type="button" onClick={() => { setPage('METHOD'); setError(''); }} className="mb-4 inline-flex items-center gap-1 text-xs font-medium text-[#667085] hover:text-[#202631]"><ArrowLeft size={14} /> Chọn phương thức khác</button>
            <div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-lg bg-rose-50 text-[#ea384d]">{method === 'CASH' ? <CircleDollarSign size={19} /> : <Smartphone size={19} />}</span><div><h2 className="text-base font-semibold">{paymentTitle}</h2><p className="mt-0.5 text-xs text-[#667085]">Mã đơn: {showtime.id}</p></div></div>

            {page === 'CASH' ? <div className="mt-5">
              <label className="block text-xs font-semibold text-[#667085]">Số tiền khách đưa (VNĐ)<input type="number" min={0} step={1000} value={cashGiven} onChange={(event) => setCashGiven(event.target.value)} placeholder="Nhập số tiền khách đưa" className="mt-1.5 h-11 w-full rounded-lg border border-[#e4e7ec] px-3 text-sm font-medium text-[#181d27] outline-none focus:border-red-400" /></label>
              <div className="mt-3 flex flex-wrap gap-2">{[total, ...CASH_OPTIONS].filter((amount, index, list) => list.indexOf(amount) === index).map((amount) => <button key={amount} type="button" onClick={() => setCashGiven(String(amount))} className={`rounded-lg border px-3 py-2 text-[11px] font-semibold ${received === amount ? 'border-[#ea384d] bg-[#fff1f2] text-[#ea384d]' : 'border-[#e4e7ec] bg-white text-[#181d27] hover:border-slate-300'}`}>{amount === total ? `Đủ ${formatVnd(amount)}` : formatVnd(amount)}</button>)}</div>
              <div className="mt-4 flex items-center justify-between rounded-[10px] border border-[#abefc6] bg-[#ecfdf3] p-4 text-[#13834a]"><span className="text-sm font-semibold">Tiền thối lại cho khách</span><strong className="text-xl">{formatVnd(change)}</strong></div>
              {received < total && <p className="mt-2 text-xs text-amber-700">Khách đưa chưa đủ {formatVnd(total - received)}.</p>}
            </div> : <div className="mt-5 rounded-xl border border-[#e4e7ec] bg-[#f8fafc] p-5">
              <div className="flex flex-col items-center gap-4 sm:flex-row"><div className="rounded-lg bg-white p-3 shadow-sm"><QRCodeCanvas value={`GALAXY-POS-MOCK|${showtime.id}|${total}`} size={176} level="M" /></div><div className="text-center sm:text-left"><p className="text-base font-semibold">Quét mã VietQR để chuyển khoản</p><p className="mt-2 text-sm text-[#667085]">Số tiền cần chuyển</p><strong className="text-2xl text-[#ea384d]">{formatVnd(total)}</strong><p className="mt-3 rounded-lg bg-amber-50 p-3 text-left text-[11px] leading-5 text-amber-800">Đây là QR demo. Sau khi kiểm tra khách đã chuyển khoản, nhân viên bấm xác nhận để hoàn tất đơn mẫu.</p></div></div>
            </div>}
            {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-red-700">{error}</p>}
            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-[#e4e7ec] pt-4 sm:flex-row sm:items-center sm:justify-between"><button type="button" onClick={() => { setPage('METHOD'); setError(''); }} className="w-full rounded-[10px] border border-[#e4e7ec] bg-[#eef0f3] px-5 py-2.5 text-sm font-semibold hover:bg-slate-200 sm:w-auto">Quay lại</button><button type="button" disabled={paying || (method === 'CASH' && received < total)} onClick={confirmPayment} className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#ea384d] px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">{paying ? 'Đang xử lý...' : method === 'CASH' ? 'Xác nhận đã thu tiền' : 'Xác nhận đã nhận chuyển khoản'}</button></div>
          </>}
        </section>

        <aside className="rounded-xl border border-[#e4e7ec] bg-white p-4">
          <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Đơn bán tại quầy</h2><span className="rounded-md border border-[#e4e7ec] bg-[#f5f6f8] px-2 py-1 text-[10px] text-[#667085]">Quầy 01</span></div>
          <hr className="my-3 border-[#e4e7ec]" />
          <div className="rounded-lg bg-[#f5f6f8] p-3"><p className="text-xs font-semibold">{movie.title}</p><p className="mt-1 text-[11px] text-[#667085]">{formatDate(new Date(`${date}T12:00:00`))} · {formatTime(showtime.startTime)} · {showtime.room?.name || showtime.roomName || 'Phòng chiếu'} (2D)</p></div>
          <div className="mt-3 space-y-2 text-xs"><p className="flex justify-between gap-2"><span className="text-[#667085]">Ghế đã chọn</span><b className="text-right text-[#ea384d]">{seats.map((seat) => seat.label).join(', ')}</b></p><p className="flex justify-between"><span className="text-[#667085]">Số lượng</span><b>{seats.length} vé</b></p><p className="flex justify-between"><span className="text-[#667085]">Tạm tính</span><span>{formatVnd(total)}</span></p><p className="flex justify-between"><span className="text-[#667085]">Giảm giá</span><span>0 đ</span></p></div>
          <hr className="my-3 border-[#e4e7ec]" /><p className="flex items-center justify-between"><span className="text-xs text-[#667085]">Tổng thanh toán</span><strong className="text-lg text-[#ea384d]">{formatVnd(total)}</strong></p>
        </aside>
      </div>
    </div>
  );
}
