import { HelpCircle, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';

const ITEMS = [
  { key: 'history', label: 'Lịch sử giao dịch', to: '/staff/bookings', icon: Ticket },
  { key: 'lookup', label: 'Tra cứu vé', to: '/staff/bookings?mode=lookup', icon: Ticket },
  { key: 'pos', label: 'Bán vé tại quầy', to: '/staff/pos', icon: Ticket },
];

export default function StaffSidebar({ activeKey }) {
  return (
    <aside className="flex h-screen w-52 shrink-0 flex-col justify-between bg-[#171a21] text-slate-300">
      <div>
        <div className="flex items-center gap-2.5 border-b border-[#262b36] px-4 py-4">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#dc2626] text-white"><Ticket className="h-4 w-4" /></div>
          <div className="min-w-0"><p className="text-[15px] leading-tight font-bold tracking-wide text-white">GALAXY</p><p className="truncate text-[9px] font-medium tracking-wider text-[#9ca3af] uppercase">Cinema Management</p></div>
        </div>
        <div className="px-3 py-5">
          <p className="px-2 text-[11px] font-semibold tracking-wide text-[#6b7280] uppercase">Nhân viên bán vé</p>
          <nav className="mt-3 space-y-1.5" aria-label="Menu nhân viên bán vé">
            {ITEMS.map(({ key, label, to, icon: Icon }) => {
              const active = activeKey === key;
              return <Link key={key} to={to} aria-current={active ? 'page' : undefined} className={`flex h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-[14px] transition ${active ? 'bg-[#dc2626] font-semibold text-white' : 'font-medium text-[#cbd5e1] hover:bg-white/5 hover:text-white'}`}><Icon className="h-4 w-4 shrink-0" /><span>{label}</span></Link>;
            })}
          </nav>
        </div>
      </div>
      <div className="border-t border-[#262b36] px-4 py-4">
        <div className="flex items-center gap-2 text-[12px] font-medium text-[#9ca3af]"><HelpCircle className="h-4 w-4 shrink-0" /><span>Trung tâm hỗ trợ</span></div>
        <div className="mt-3 flex items-center gap-2 text-[11px] whitespace-nowrap text-[#9ca3af]"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22c55e]" /><span>Hệ thống hoạt động ổn định</span></div>
        <p className="mt-1.5 text-[11px] text-[#6b7280]">Galaxy POS v2.4</p>
      </div>
    </aside>
  );
}
