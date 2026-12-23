import { useEffect } from 'react';
import { HelpCircle, History, Ticket, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import BrandLogo from '@/components/common/BrandLogo';

const ITEMS = [
  { key: 'history', label: 'Lịch sử giao dịch', to: '/staff/bookings', icon: History },
  { key: 'pos', label: 'Bán vé tại quầy', to: '/staff/pos', icon: Ticket },
];

function StaffSidebarContent({ activeKey, isMobile = false, onClose }) {
  return (
    <>
      <div>
        <div className="flex h-16 items-center justify-between gap-2 border-b border-[#262b36] px-4">
          <BrandLogo className="min-w-0 shrink-0 text-white" />
          {isMobile && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng menu nhân viên"
              className="rounded-lg p-1.5 text-[#9ca3af] transition hover:bg-white/10 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        <div className="px-3 py-5">
          <p className="px-2 text-[11px] font-semibold tracking-wide text-[#6b7280] uppercase">Nhân viên bán vé</p>
          <nav className="mt-3 space-y-1.5" aria-label="Menu nhân viên bán vé">
            {ITEMS.map(({ key, label, to, icon: Icon }) => {
              const active = activeKey === key;
              return <Link key={key} to={to} onClick={onClose} aria-current={active ? 'page' : undefined} className={`flex h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-[14px] transition ${active ? 'bg-[#dc2626] font-semibold text-white' : 'font-medium text-[#cbd5e1] hover:bg-white/5 hover:text-white'}`}><Icon className="h-4 w-4 shrink-0" /><span>{label}</span></Link>;
            })}
          </nav>
        </div>
      </div>
      <div className="border-t border-[#262b36] px-4 py-4">
        <div className="flex items-center gap-2 text-[12px] font-medium text-[#9ca3af]"><HelpCircle className="h-4 w-4 shrink-0" /><span>Trung tâm hỗ trợ</span></div>
        <div className="mt-3 flex items-center gap-2 text-[11px] whitespace-nowrap text-[#9ca3af]"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22c55e]" /><span>Hệ thống hoạt động ổn định</span></div>
        <p className="mt-1.5 text-[11px] text-[#6b7280]">Galaxy POS v2.4</p>
      </div>
    </>
  );
}

export default function StaffSidebar({ activeKey }) {
  return (
    <aside className="hidden h-full w-52 shrink-0 flex-col justify-between overflow-y-auto bg-[#171a21] text-slate-300 lg:flex">
      <StaffSidebarContent activeKey={activeKey} />
    </aside>
  );
}

export function StaffMobileSidebar({ isOpen, activeKey, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Đóng menu nhân viên"
        onClick={onClose}
        className="fixed inset-0 z-40 cursor-default bg-black/50 lg:hidden"
      />
      <aside className="fixed inset-y-0 left-0 z-50 flex h-full w-60 flex-col justify-between overflow-y-auto bg-[#171a21] text-slate-300 shadow-xl lg:hidden">
        <StaffSidebarContent activeKey={activeKey} isMobile onClose={onClose} />
      </aside>
    </>
  );
}
