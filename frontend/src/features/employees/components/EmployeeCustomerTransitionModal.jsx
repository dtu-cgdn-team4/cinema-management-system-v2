import { useEffect } from 'react';
import { ArrowRight, TriangleAlert, UserRound, X } from 'lucide-react';

function getName(employee) {
  return employee?.hoTen || employee?.fullName || employee?.tenTaiKhoan || 'Nhân viên';
}

function getUsername(employee) {
  return employee?.tenTaiKhoan || employee?.username || '';
}

function getAvatar(employee) {
  return employee?.anhThe || employee?.avatarUrl || '';
}

export default function EmployeeCustomerTransitionModal({
  employee,
  isSubmitting = false,
  error = '',
  onClose,
  onConfirm,
}) {
  const name = getName(employee);
  const avatar = getAvatar(employee);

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

  const initials = name.trim().split(/\s+/).slice(-2).map((part) => part[0]).join('').toUpperCase();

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
        aria-labelledby="employee-transition-title"
        className="my-auto w-full max-w-[600px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between px-6 pb-3 pt-6">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-rose-50 text-rose-600">
              <TriangleAlert className="h-5 w-5" />
            </span>
            <h2 id="employee-transition-title" className="text-xl font-bold text-slate-900">
              Ghi nhận nghỉ việc?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng"
            className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="px-6 pb-6 pt-2">
          <p className="mb-5 pl-12 text-sm leading-5 text-slate-600">
            Sau khi xác nhận, tài khoản nhân viên sẽ được chuyển sang tài khoản khách hàng.
          </p>

          <div className="flex items-center gap-4 rounded-lg bg-slate-50 px-4 py-3">
            <div className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200 bg-white text-base font-semibold text-slate-500">
              <span aria-hidden="true">{initials || <UserRound className="h-5 w-5" />}</span>
              {avatar && (
                <img
                  src={avatar}
                  alt={`Ảnh đại diện ${name}`}
                  className="absolute inset-0 h-full w-full object-cover"
                  onError={(event) => event.currentTarget.remove()}
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
              {getUsername(employee) && (
                <p className="mt-0.5 truncate text-xs text-slate-500">{getUsername(employee)}</p>
              )}
              <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                <span>Nhân viên</span>
                <ArrowRight className="h-3 w-3" />
                <span>Khách hàng</span>
              </div>
            </div>
          </div>

          <p className="mt-5 text-sm font-medium text-slate-800">
            Tài khoản sẽ không còn quyền truy cập dành cho nhân viên.
          </p>
          <p className="mt-3 text-sm leading-5 text-slate-500">
            Thông tin tài khoản và lịch sử giao dịch vẫn được giữ lại. Người dùng có thể tiếp tục sử dụng dịch vụ với vai trò khách hàng.
          </p>
          <p className="mt-3 text-sm leading-5 text-slate-600">
            Nếu nhân viên đã bán vé, hồ sơ sẽ được lưu với trạng thái đã nghỉ việc để tra cứu lịch sử.
          </p>
          {error && <p role="alert" className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        </div>

        <footer className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => onConfirm?.(employee)}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#E11D48] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Đang ghi nhận...' : 'Xác nhận nghỉ việc'}
          </button>
        </footer>
      </section>
    </div>
  );
}
