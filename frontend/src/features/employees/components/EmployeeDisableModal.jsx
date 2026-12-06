import { useEffect } from 'react';
import { TriangleAlert, X } from 'lucide-react';
import EmployeeAvatar from './EmployeeAvatar';

export default function EmployeeDisableModal({
  employee,
  isSubmitting = false,
  error = '',
  onClose,
  onConfirm,
}) {
  useEffect(() => {
    if (!employee) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [employee, isSubmitting, onClose]);

  if (!employee) return null;

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose?.();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="employee-disable-title"
        className="my-auto w-full max-w-[440px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between px-5 pb-3 pt-5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-rose-50 text-rose-600">
              <TriangleAlert className="h-4 w-4" />
            </span>
            <h2 id="employee-disable-title" className="text-base font-bold text-slate-900">
              Xác nhận vô hiệu hóa tài khoản?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng"
            className="rounded-md p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="px-5 pb-5">
          <p className="mb-4 pl-[42px] text-xs leading-5 text-slate-600">
            Bạn có chắc chắn muốn vô hiệu hóa tài khoản này?
          </p>

          <div className="flex items-center gap-3 rounded-md bg-slate-50 px-3 py-2.5">
            <EmployeeAvatar name={employee.hoTen} src={employee.anhThe} size="modal" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">{employee.hoTen || 'Nhân viên'}</p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {employee.maNhanVien}{employee.tenTaiKhoan ? ` · ${employee.tenTaiKhoan}` : ''}
              </p>
            </div>
          </div>

          <p className="mt-3 text-[11px] font-medium text-slate-800">
            Tài khoản sẽ không thể đăng nhập sau khi bị vô hiệu hóa.
          </p>
          <p className="mt-2 text-[11px] leading-4 text-slate-500">
            Hồ sơ nhân viên và dữ liệu bán vé vẫn được giữ lại. Đây là thao tác một chiều, không thể khôi phục tài khoản.
          </p>
          {error && <p role="alert" className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
        </div>

        <footer className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => onConfirm?.(employee)}
            disabled={isSubmitting}
            className="rounded-md bg-[#E11D48] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Đang xử lý...' : 'Xác nhận vô hiệu hóa'}
          </button>
        </footer>
      </section>
    </div>
  );
}
