import { useState } from 'react';
import {
  Armchair, Bell, ChartNoAxesCombined, ChevronDown, ChevronRight, Clapperboard,
  ContactRound, HelpCircle, LayoutDashboard, LogOut, Ticket, Users,
  Search,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

const NAV_ITEMS = [
  { label: 'Tổng quan', icon: LayoutDashboard },
  { label: 'Phim', icon: Clapperboard, path: '/admin/movies' },
  { label: 'Đặt vé', icon: Ticket },
  { label: 'Phòng chiếu', icon: Armchair },
  { label: 'Thành viên', icon: Users },
  { label: 'Nhân viên', icon: ContactRound, path: '/admin/employees' },
  { label: 'Thống kê', icon: ChartNoAxesCombined, path: '/admin/reports/movies' },
];

export default function EmployeeAdminShell({ children, keyword, onKeywordChange, onToast }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const displayName = user?.fullName || user?.username || 'Quản trị viên';
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'A';

  const handleNavigation = (item) => {
    if (item.path) navigate(item.path);
    else onToast?.('info', `Phân hệ "${item.label}" thuộc phạm vi task khác.`);
  };

  return (
    <div className="flex h-screen min-h-0 overflow-hidden bg-[#F5F6F8] font-sans text-slate-900">
      <aside className="flex h-full w-52 shrink-0 flex-col justify-between overflow-hidden bg-[#14151A] text-slate-300 lg:w-56">
        <div>
          <div className="flex h-16 items-center gap-3 border-b border-white/10 px-4">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#E11D48] text-sm font-bold text-white">G</div>
            <div className="min-w-0"><p className="font-display text-sm font-bold tracking-wider text-white">GALAXY</p><p className="truncate text-[9px] font-medium tracking-wider text-slate-400 uppercase">Cinema Management</p></div>
          </div>
          <div className="px-3 py-5">
            <p className="px-3 text-[9px] font-bold tracking-wider text-slate-500 uppercase">Không gian quản trị</p>
            <nav className="mt-3 space-y-1" aria-label="Menu quản trị">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.label === 'Nhân viên';
                return (
                  <button key={item.label} type="button" onClick={() => handleNavigation(item)} aria-current={active ? 'page' : undefined} className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[12px] font-medium transition ${active ? 'bg-[#E11D48] font-semibold text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
                    <Icon className="h-4 w-4 shrink-0" /><span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
        <div className="border-t border-white/10 p-4 text-[10px] text-slate-400">
          <div className="flex items-center gap-2 text-slate-300"><HelpCircle className="h-4 w-4" /><span>Trung tâm hỗ trợ</span></div>
          <div className="mt-3 flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /><span>Hệ thống hoạt động ổn định</span></div>
          <p className="mt-1 pl-3.5 text-[9px] text-slate-500">Galaxy Admin</p>
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <nav className="flex min-w-0 items-center gap-1.5 text-[10px] font-medium text-slate-500" aria-label="Breadcrumb">
            <span className="hidden sm:inline">Quản lý nhân viên</span><ChevronRight className="h-3.5 w-3.5 shrink-0" /><span className="truncate font-semibold text-slate-900">Danh sách nhân viên</span>
          </nav>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3.5">
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input value={keyword} onChange={(event) => onKeywordChange(event.target.value)} placeholder="Tìm kiếm toàn hệ thống..." aria-label="Tìm kiếm nhân viên" className="w-60 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-11 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#E11D48] focus:bg-white" />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">⌘ K</span>
            </div>
            <button type="button" onClick={() => onToast?.('info', 'Hiện chưa có thông báo hệ thống mới.')} aria-label="Thông báo" className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"><Bell className="h-4 w-4" /></button>
            <div className="relative border-l border-slate-200 pl-2 sm:pl-3.5">
              <button type="button" aria-expanded={isUserMenuOpen} onClick={() => setIsUserMenuOpen((open) => !open)} className="flex items-center gap-2 rounded-lg py-1 text-left hover:bg-slate-50 sm:gap-2.5 sm:pr-1">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-900 text-xs font-bold text-white">{avatarInitial}</span>
                <span className="hidden leading-tight sm:block"><span className="block text-[10px] font-bold text-slate-900">{displayName}</span><span className="text-[9px] text-slate-500">Quản trị viên</span></span>
                <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" />
              </button>
              {isUserMenuOpen && <div className="absolute right-0 z-30 mt-2 w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"><button type="button" onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"><LogOut className="h-3.5 w-3.5" />Đăng xuất</button></div>}
            </div>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
