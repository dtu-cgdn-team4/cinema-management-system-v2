import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// Hai luồng tạo/bổ sung nhân viên độc lập trong menu "+ Thêm nhân viên"
const OPTIONS = [
  {
    title: 'Thêm nhân viên mới',
    description: 'Tạo tài khoản và hồ sơ nhân viên mới',
    path: '/admin/employees/new',
  },
  {
    title: 'Chuyển khách hàng thành nhân viên',
    description: 'Sử dụng tài khoản khách hàng đã có',
    path: '/admin/employees/promote',
  },
];

/** Menu thả xuống ở trang danh sách nhân viên để chọn luồng Thêm mới hoặc Chuyển đổi khách hàng. */
export default function EmployeeCreateMenu({ onToast }) {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleOptionClick = (option) => {
    setIsOpen(false);
    if (option.path) {
      navigate(option.path);
      return;
    }
    onToast?.('info', option.message);
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D48] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700"
      >
        <Plus className="h-4 w-4" />
        <span>Thêm nhân viên</span>
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Thêm nhân viên"
          className="absolute right-0 z-30 mt-3 w-[min(17.25rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-slate-200 bg-white p-2 shadow-xl"
        >
          <p className="px-2.5 pb-1 pt-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500">
            Thêm nhân viên
          </p>
          {OPTIONS.map((option, index) => (
            <div key={option.title}>
              {index > 0 && <div className="mx-2.5 border-t border-slate-200" />}
              <button
                type="button"
                role="menuitem"
                onClick={() => handleOptionClick(option)}
                className="flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-3 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
              >
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold text-slate-900">{option.title}</span>
                  <span className="mt-1 block text-[9px] leading-4 text-slate-500">{option.description}</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
