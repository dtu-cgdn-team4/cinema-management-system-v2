import { useEffect, useState } from 'react';
import { ChevronRight, Printer, X } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  formatBookingCurrency,
  formatCollectedShort,
  formatTicketShowtime,
} from '../utils/staffBookingFormat';

const BARCODE_WIDTHS = [3, 5, 2, 2, 6, 3, 4, 2, 3, 4, 3, 2, 4, 2, 2, 2];

function buildPaymentSummary(detail) {
  const parts = [detail?.channel || 'ONLINE'];
  const paymentMethod = detail?.payments?.[0]?.method;
  if (paymentMethod) parts.push(paymentMethod);
  if (Number(detail?.discountAmount) > 0) {
    parts.push(`KM: -${formatBookingCurrency(detail.discountAmount)}`);
  }
  return parts.join(' • ');
}

/** Modal xem trước vé khổ nhiệt 80mm (tách mỗi ghế 1 vé), hỗ trợ Enter xác nhận & Esc hủy. */
export default function TicketPreviewPdfModal({
  detail,
  isConfirming,
  onClose,
  onConfirmAndExport,
}) {
  const seats = detail?.seats ?? [];
  const [selectedIndex, setSelectedIndex] = useState(0);

  const safeIndex = Math.min(selectedIndex, Math.max(0, seats.length - 1));
  const currentSeat = seats[safeIndex];
  const isExpired = detail?.pickupStatus === 'EXPIRED';
  const isCollected = detail?.pickupStatus === 'COLLECTED';

  useEffect(() => {
    if (!detail) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowRight' && seats.length > 1) {
        setSelectedIndex((prev) => (prev + 1) % seats.length);
        return;
      }
      if (event.key === 'ArrowLeft' && seats.length > 1) {
        setSelectedIndex((prev) => (prev - 1 + seats.length) % seats.length);
        return;
      }
      if (event.key === 'Enter' && !isConfirming && !isExpired) {
        const tag = event.target?.tagName;
        const isButton = tag === 'BUTTON' || tag === 'A';
        if (!isButton) {
          event.preventDefault();
          onConfirmAndExport();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [detail, seats.length, isConfirming, isExpired, onClose, onConfirmAndExport]);

  if (!detail) return null;

  const cinemaName = detail.cinema?.name || 'GALAXY CINEMA';
  const cinemaBadgeLetter = cinemaName.trim().charAt(0).toUpperCase() || 'G';
  const requiresReprintReason = isCollected && Number(detail.printCount ?? 0) >= 1;
  const primaryButtonText = isConfirming
    ? 'Đang xử lý...'
    : requiresReprintReason
      ? 'In lại PDF (cần lý do)'
      : isCollected
        ? 'Xuất PDF'
        : 'Xác nhận & Xuất PDF';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-[520px] flex-col overflow-hidden rounded-2xl border border-[#e7e9ed] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#f1f5f9] px-6">
          <div className="flex items-center gap-2.5">
            <h2 id="ticket-preview-title" className="text-[18px] font-bold text-[#202631]">
              Xem trước &amp; Xuất vé PDF
            </h2>
            <span className="rounded-md bg-[#eef2f6] px-2.5 py-1 text-[11px] font-semibold text-[#475569]">
              Khổ nhiệt 80mm
            </span>
          </div>

          <div className="flex items-center gap-2">
            {seats.length === 1 && (
              <span className="rounded-md border border-[#86efac] bg-[#dcfce7] px-2.5 py-1 text-[11px] font-semibold text-[#15803d]">
                Vé 1 / 1
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng xem trước"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f8fafc] text-[#64748b] transition hover:bg-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Nội dung cuộn được trên màn hình thấp */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {/* Cảnh báo trạng thái đặc biệt */}
          {isCollected && (
            <div className="mb-3 rounded-lg border border-[#86efac] bg-[#dcfce7]/70 px-3.5 py-2 text-xs font-medium text-[#15803d]">
              {requiresReprintReason
                ? `Đơn này đã nhận vé (${formatCollectedShort(detail.collectedAt)}) và đã in ${detail.printCount} lần. Bấm "In lại PDF" để nhập lý do kiểm soát.`
                : `Đơn này đã được nhận vé (${formatCollectedShort(detail.collectedAt)}). Bạn có thể xuất bản PDF lần đầu.`}
            </div>
          )}
          {isExpired && (
            <div className="mb-3 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2 text-xs font-medium text-[#dc2626]">
              Suất chiếu đã kết thúc — không thể nhận vé hoặc xuất PDF.
            </div>
          )}

          {/* Thanh chuyển trang vé khi đơn có nhiều ghế */}
          {seats.length > 1 && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2">
              <span className="text-[12px] font-semibold text-[#475569]">
                Mỗi ghế 1 vé • Trang {safeIndex + 1}/{seats.length}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {seats.map((seat, idx) => {
                  const active = idx === safeIndex;
                  return (
                    <button
                      key={seat.ticketCode || `${seat.seatCode}-${idx}`}
                      type="button"
                      onClick={() => setSelectedIndex(idx)}
                      className={`inline-flex h-7 items-center gap-1 rounded-[6px] px-2.5 text-[12px] font-semibold transition ${
                        active
                          ? 'bg-[#dc2626] text-white'
                          : 'border border-[#cbd5e1] bg-[#f1f5f9] text-[#334155] hover:bg-slate-200'
                      }`}
                    >
                      <span>
                        Vé {idx + 1} ({seat.seatCode})
                      </span>
                      {!active && idx === seats.length - 1 && (
                        <ChevronRight className="h-3 w-3 text-[#64748b]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Khay mô phỏng cuộn giấy nhiệt 80mm */}
          <div className="rounded-xl bg-[#f1f5f9] p-5">
            <div className="mx-auto w-full max-w-[360px] rounded-lg border border-[#cbd5e1] bg-white px-5 py-4 text-[#202631] shadow-xs">
              {/* Răng cưa / đường nét đứt trên */}
              <div className="border-t border-dashed border-[#cbd5e1] pb-4" />

              {/* Thương hiệu rạp */}
              <div className="flex flex-col items-center text-center">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#dc2626] text-sm font-bold text-white">
                    {cinemaBadgeLetter}
                  </span>
                  <span className="text-[17px] font-bold tracking-tight text-[#202631] uppercase">
                    {cinemaName}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-[#64748b]">
                  {detail.cinema?.address || 'Hệ thống rạp chiếu phim Galaxy Cinema'}
                </p>
              </div>

              <div className="my-3.5 border-t border-dashed border-[#cbd5e1]" />

              <p className="text-center text-[13px] font-bold tracking-wide text-[#dc2626]">
                VÉ XEM PHIM / MOVIE TICKET
              </p>

              {/* Thông tin phim & khách hàng (chỉ ghi tên phim, không ghi định dạng theo Q&A #62) */}
              <dl className="mt-3.5 space-y-2 text-[12px]">
                <div className="flex items-start gap-3">
                  <dt className="w-24 shrink-0 text-[#64748b]">Phim:</dt>
                  <dd className="font-semibold text-[#202631]">{detail.movie?.title || '--'}</dd>
                </div>
                <div className="flex items-start gap-3">
                  <dt className="w-24 shrink-0 text-[#64748b]">Phòng chiếu:</dt>
                  <dd className="font-semibold text-[#202631]">{detail.room?.name || '--'}</dd>
                </div>
                <div className="flex items-start gap-3">
                  <dt className="w-24 shrink-0 text-[#64748b]">Suất chiếu:</dt>
                  <dd className="font-semibold text-[#202631]">
                    {formatTicketShowtime(detail.showtime?.startsAt)}
                  </dd>
                </div>
                <div className="flex items-start gap-3">
                  <dt className="w-24 shrink-0 text-[#64748b]">Mã đặt vé:</dt>
                  <dd className="font-semibold text-[#202631]">{detail.bookingCode}</dd>
                </div>
                <div className="flex items-start gap-3">
                  <dt className="w-24 shrink-0 text-[#64748b]">Khách hàng:</dt>
                  <dd className="font-semibold text-[#202631]">
                    {detail.customer?.name || '--'}
                  </dd>
                </div>
                <div className="flex items-start gap-3">
                  <dt className="w-24 shrink-0 text-[#64748b]">Số điện thoại:</dt>
                  <dd className="font-semibold text-[#202631] tabular-nums">
                    {detail.customer?.phoneNumber || '--'}
                  </dd>
                </div>
              </dl>

              <p className="mt-2.5 text-[10px] font-medium text-[#475569]">
                {buildPaymentSummary(detail)}
              </p>

              {/* Ô số ghế nổi bật */}
              <div className="mt-3.5 flex items-center justify-between rounded-lg border border-[#fecaca] bg-[#fef2f2] px-4 py-3">
                <span className="text-[11px] font-semibold tracking-wide text-[#991b1b]">
                  SỐ GHẾ / SEAT
                </span>
                <span className="text-[22px] leading-none font-bold text-[#dc2626]">
                  {currentSeat?.seatCode || '--'}
                </span>
              </div>

              {/* Giá từng vé */}
              <div className="mt-3.5 flex items-center justify-between text-[13px]">
                <span className="font-medium text-[#475569]">
                  {seats.length > 1
                    ? `Giá vé (Vé ${safeIndex + 1}/${seats.length}):`
                    : 'Giá vé:'}
                </span>
                <span className="text-[15px] font-bold text-[#202631] tabular-nums">
                  {formatBookingCurrency(currentSeat?.price ?? detail.totalAmount)}
                </span>
              </div>

              <div className="my-3.5 border-t border-dashed border-[#cbd5e1]" />

              {/* Mã vạch trang trí + QR riêng từng ghế */}
              <div className="flex items-center justify-between gap-3 px-2">
                <div className="flex flex-1 flex-col items-center">
                  <div className="flex h-11 items-end gap-[5px]" aria-hidden="true">
                    {BARCODE_WIDTHS.map((width, index) => (
                      <span
                        key={index}
                        className="block h-full bg-[#111827]"
                        style={{ width: `${width}px` }}
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-[12px] font-semibold text-[#374151]">
                    {currentSeat?.ticketCode || detail.bookingCode}
                  </p>
                </div>

                <div className="shrink-0 rounded border border-[#cbd5e1] bg-white p-1">
                  <QRCodeCanvas
                    value={currentSeat?.ticketCode || detail.bookingCode}
                    size={52}
                    level="M"
                    bgColor="#ffffff"
                    fgColor="#111827"
                  />
                </div>
              </div>

              <div className="mt-4 border-t border-dashed border-[#cbd5e1]" />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-[#f1f5f9] bg-[#f8fafc] px-6 py-4">
          <button
            type="button"
            disabled={isConfirming}
            onClick={onClose}
            className="h-10 rounded-lg border border-[#d1d5db] bg-white px-6 text-[14px] font-semibold text-[#374151] transition hover:bg-slate-100 disabled:opacity-50"
          >
            Hủy
          </button>

          <button
            type="button"
            disabled={isConfirming || isExpired}
            onClick={onConfirmAndExport}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#dc2626] px-5 text-[14px] font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Printer className="h-4 w-4" />
            <span>{primaryButtonText}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
