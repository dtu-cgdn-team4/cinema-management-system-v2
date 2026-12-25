import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Printer, X } from 'lucide-react';
import { REPRINT_REASON_OPTIONS, validateReprintReason } from '../utils/staffBookingFormat';

/** Popup bắt buộc chọn/nhập lý do trước khi in lại vé từ lần thứ 2 trở đi. */
export default function ReprintReasonModal({
  target,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}) {
  const [reasonCode, setReasonCode] = useState('KET_GIAY');
  const [reasonDetail, setReasonDetail] = useState('');
  const [localError, setLocalError] = useState('');
  const detailInputRef = useRef(null);

  useEffect(() => {
    if (!target) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, isSubmitting, onClose]);

  if (!target) return null;

  const nextReprintNumber = Math.max(1, Number(target.printCount || 1));
  const needsDetail = reasonCode === 'KHAC';
  const trimmedLength = reasonDetail.trim().length;
  const displayedError = localError || errorMessage;
  const hasDetailError = Boolean(localError && needsDetail && trimmedLength < 5);

  const handleSelectReason = (code) => {
    setReasonCode(code);
    setLocalError('');
    if (code === 'KHAC') {
      window.setTimeout(() => detailInputRef.current?.focus(), 20);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationError = validateReprintReason(reasonCode, reasonDetail);
    if (validationError) {
      setLocalError(validationError);
      if (reasonCode === 'KHAC') detailInputRef.current?.focus();
      return;
    }
    setLocalError('');
    onSubmit({ reasonCode, reasonDetail: reasonDetail.trim() });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reprint-reason-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-[2px] sm:p-4"
      onClick={() => !isSubmitting && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-[480px] flex-col overflow-hidden rounded-2xl border border-[#e7e9ed] bg-white shadow-2xl"
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#f1f5f9] px-5 sm:px-6">
          <div>
            <h2 id="reprint-reason-title" className="text-[17px] font-bold text-[#202631]">
              Nhập lý do in lại vé
            </h2>
            <p className="text-[12px] text-[#475569]">
              Mã đơn <span className="font-semibold text-[#202631]">{target.bookingCode}</span> • Lần in lại thứ {nextReprintNumber}
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Đóng hộp thoại lý do in lại"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f8fafc] text-[#475569] transition hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Mọi lượt in lại đều được lưu nhật ký kiểm soát và đóng dấu đỏ <strong>BẢN IN LẠI LẦN {nextReprintNumber}</strong> trên vé.
            </span>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-[13px] font-semibold text-[#202631]">
              Chọn lý do in lại <span className="text-[#dc2626]">*</span>
            </legend>
            <div className="grid grid-cols-1 gap-2">
              {REPRINT_REASON_OPTIONS.map((option) => {
                const selected = reasonCode === option.code;
                return (
                  <label
                    key={option.code}
                    className={`flex min-h-[42px] cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2.5 text-[13px] transition focus-within:ring-2 focus-within:ring-[#dc2626]/30 ${
                      selected
                        ? 'border-[#dc2626] bg-[#fef2f2] font-semibold text-[#202631]'
                        : 'border-[#cbd5e1] bg-white text-[#334155] hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="reprintReason"
                      value={option.code}
                      checked={selected}
                      onChange={() => handleSelectReason(option.code)}
                      className="h-4 w-4 accent-[#dc2626]"
                    />
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="reprint-reason-detail"
                className="block text-[13px] font-semibold text-[#202631]"
              >
                Ghi chú chi tiết{' '}
                {needsDetail ? (
                  <span className="text-[#dc2626]">* (tối thiểu 5 ký tự)</span>
                ) : (
                  <span className="font-normal text-[#475569]">(tùy chọn)</span>
                )}
              </label>
              <span
                className={`text-[12px] tabular-nums ${
                  needsDetail && trimmedLength < 5 ? 'font-semibold text-[#b91c1c]' : 'text-[#475569]'
                }`}
              >
                {reasonDetail.length}/500
              </span>
            </div>
            <textarea
              ref={detailInputRef}
              id="reprint-reason-detail"
              rows={3}
              maxLength={500}
              value={reasonDetail}
              aria-invalid={hasDetailError}
              aria-describedby={displayedError ? 'reprint-reason-error' : 'reprint-reason-hint'}
              onChange={(e) => {
                setReasonDetail(e.target.value);
                setLocalError('');
              }}
              placeholder={
                needsDetail
                  ? 'Mô tả rõ nguyên nhân cần in lại vé (VD: Khách để quên vé ngoài xe)...'
                  : 'Nhập thêm ghi chú nếu cần đối chiếu với quản trị viên...'
              }
              className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-[13px] text-[#202631] placeholder:text-[#6b7280] focus:outline-none ${
                hasDetailError
                  ? 'border-[#dc2626] bg-[#fef2f2]/40 focus:border-[#dc2626]'
                  : 'border-[#cbd5e1] focus:border-[#dc2626]'
              }`}
            />
            {needsDetail && trimmedLength > 0 && trimmedLength < 5 && !displayedError && (
              <p id="reprint-reason-hint" className="mt-1 text-[12px] text-[#b91c1c]">
                Cần nhập thêm ít nhất {5 - trimmedLength} ký tự nữa.
              </p>
            )}
          </div>

          {displayedError && (
            <p
              id="reprint-reason-error"
              role="alert"
              className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] font-semibold text-[#b91c1c]"
            >
              {displayedError}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[#f1f5f9] bg-[#f8fafc] px-5 py-3.5 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="h-10 w-full rounded-lg border border-[#cbd5e1] bg-white px-5 text-[13px] font-semibold text-[#334155] transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] disabled:opacity-50 sm:w-auto"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#dc2626] px-5 text-[13px] font-semibold text-white transition hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{isSubmitting ? 'Đang xuất PDF...' : 'Xác nhận in lại PDF'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
