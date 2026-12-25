import { AlertTriangle, Loader2, X } from 'lucide-react';

/**
 * Hộp thoại xác nhận ngừng áp dụng (xóa mềm) chương trình khuyến mãi.
 */
export default function PromotionStopModal({ promotion, isOpen, isSubmitting, onClose, onConfirm }) {
  if (!isOpen || !promotion) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stop-promotion-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[#E11D48]">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2 id="stop-promotion-title" className="text-sm font-bold text-slate-900">
                Ngừng áp dụng khuyến mãi?
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Chương trình sẽ bị ẩn khỏi trang Ưu đãi và không thể áp dụng cho đơn mới.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <p className="font-bold text-slate-900">{promotion.title}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-slate-600">
            <span>
              {promotion.autoApplied ? 'Tự động áp dụng' : `Mã: ${promotion.code}`}
            </span>
            <span>•</span>
            <span>
              Đã dùng:{' '}
              <strong className="text-slate-900">{promotion.usageCount ?? 0} đơn</strong>
            </span>
          </div>
          {(promotion.usageCount ?? 0) > 0 && (
            <p className="mt-2 text-[11px] text-amber-700">
              Chương trình đã phát sinh đơn hàng nên sẽ được chuyển sang trạng thái Ngừng áp dụng để giữ lịch sử đặt vé.
            </p>
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => onConfirm(promotion.id)}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Xác nhận ngừng</span>
          </button>
        </div>
      </div>
    </div>
  );
}
