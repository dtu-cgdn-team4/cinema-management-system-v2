import { X } from 'lucide-react';
import spinner from '../../../assets/spinner.svg';

/**
 * Hộp thoại phủ trang của bước thanh toán (Figma "Thanh toán – Đang xử lý", "Thất bại", "Hết giờ giữ ghế").
 * `loading` hiện vòng quay thay cho biểu tượng lỗi; `children` là các nút.
 */
export default function StatusDialog({ loading = false, title, message, footer, children }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 px-4">
      <div
        role={loading ? 'status' : 'alertdialog'}
        aria-modal="true"
        aria-label={title}
        className="flex w-full max-w-118 flex-col items-center gap-3 rounded-2xl border border-line bg-surface px-6 py-6 text-center shadow-2xl"
      >
        {loading ? (
          <img src={spinner} alt="" className="size-10 animate-spin" />
        ) : (
          <span className="grid size-13 place-items-center rounded-full border border-brand/40 bg-brand/15 text-brand">
            <X size={24} strokeWidth={1.5} absoluteStrokeWidth />
          </span>
        )}
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="text-xs leading-5 text-zinc-300">{message}</p>
        {children && <div className="mt-1 flex w-full flex-col gap-2.5">{children}</div>}
        {footer && <p className="text-[10px] text-muted">{footer}</p>}
      </div>
    </div>
  );
}
