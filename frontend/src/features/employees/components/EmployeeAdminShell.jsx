import { useEffect, useState } from 'react';
import {
  Armchair, Bell, ChartNoAxesCombined, ChevronDown, ChevronRight, Clapperboard,
  ContactRound, HelpCircle, LayoutDashboard, LogOut, Menu, Search, Ticket, Users, X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

const NAV_ITEMS = [
  { label: 'Tổng quan', icon: LayoutDashboard },
  { label: 'Phim', icon: Clapperboard, path: '/admin/movies' },
  { label: 'Đặt vé', icon: Ticket, path: '/admin/bookings' },
  { label: 'Phòng chiếu', icon: Armchair },
  { label: 'Thành viên', icon: Users },
  { label: 'Nhân viên', icon: ContactRound, path: '/admin/employees' },
  { label: 'Thống kê', icon: ChartNoAxesCombined, path: '/admin/reports/movies' },
];

export default function EmployeeAdminShell({
  children,
  keyword = '',
  onKeywordChange,
  onToast,
  breadcrumbCurrent = 'Danh sách nhân viên',
  breadcrumbParentTo,
  sidebarWidthClass = 'w-52 lg:w-56',
  headerHeightClass = 'h-16',
  activeNavBgClass = 'bg-[#E11D48]',
  bodyBgClass = 'bg-[#F5F6F8]',
}) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [localKeyword, setLocalKeyword] = useState('');
  const displayName = user?.fullName || user?.username || 'Quản trị viên';
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'A';
  const searchValue = onKeywordChange ? keyword : localKeyword;

  useEffect(() => {
    if (!isMobileSidebarOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileSidebarOpen]);

  const handleNavigation = (item) => {
    setIsMobileSidebarOpen(false);
    if (item.path) navigate(item.path);
    else onToast?.('info', `Phân hệ "${item.label}" thuộc phạm vi task khác.`);
  };

  const handleSearchChange = (event) => {
    if (onKeywordChange) {
      onKeywordChange(event.target.value);
    } else {
      setLocalKeyword(event.target.value);
    }
  };

  const renderSidebarContent = (isMobileDrawer = false) => (
    <>
      <div>
        <div className="flex h-16 items-center justify-between gap-2 border-b border-white/10 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${activeNavBgClass} text-sm font-bold text-white`}>G</div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold tracking-wider text-white">GALAXY</p>
              <p className="truncate text-[9px] font-medium tracking-wider text-slate-400 uppercase">Cinema Management</p>
            </div>
          </div>
          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(false)}
              aria-label="Đóng menu quản trị"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white md:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="px-3 py-5">
          <p className="px-3 text-[9px] font-bold tracking-wider text-slate-500 uppercase">Không gian quản trị</p>
          <nav className="mt-3 space-y-1" aria-label="Menu quản trị">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.label === 'Nhân viên';
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNavigation(item)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[12px] font-medium transition ${active ? `${activeNavBgClass} font-semibold text-white` : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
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
    </>
  );

  return (
    <div className={`flex h-screen min-h-0 overflow-hidden ${bodyBgClass} font-sans text-slate-900`}>
      <aside className={`hidden h-full ${sidebarWidthClass} shrink-0 flex-col justify-between overflow-hidden bg-[#14151A] text-slate-300 md:flex`}>
        {renderSidebarContent(false)}
      </aside>

      {isMobileSidebarOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setIsMobileSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/50 md:hidden"
          />
          <aside
            aria-label="Menu quản trị di động"
            className={`fixed inset-y-0 left-0 z-50 flex h-full ${sidebarWidthClass} flex-col justify-between overflow-y-auto bg-[#14151A] text-slate-300 shadow-xl md:hidden`}
          >
            {renderSidebarContent(true)}
          </aside>
        </>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className={`flex ${headerHeightClass} shrink-0 items-center justify-between gap-3 border-b border-[#e7e9ed] bg-white px-4 sm:px-6 lg:px-8`}>
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Mở menu quản trị"
              aria-expanded={isMobileSidebarOpen}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e7e9ed] text-[#202631] transition hover:bg-slate-100 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-[#667080]" aria-label="Breadcrumb">
              {breadcrumbParentTo ? (
                <button
                  type="button"
                  onClick={() => navigate(breadcrumbParentTo)}
                  className="hidden cursor-pointer truncate transition hover:text-[#202631] sm:inline"
                >
                  Quản lý nhân viên
                </button>
              ) : (
                <span className="hidden sm:inline">Quản lý nhân viên</span>
              )}
              <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[#667080] sm:inline" />
              <span className="truncate font-semibold text-[#202631]">{breadcrumbCurrent}</span>
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-5">
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667080]" />
              <input value={searchValue} onChange={handleSearchChange} placeholder="Tìm kiếm toàn hệ thống..." aria-label="Tìm kiếm nhân viên" className="h-10 w-[264px] rounded-lg border border-[#d9d9d9] bg-white py-1.5 pl-9 pr-12 text-[13px] text-[#111827] outline-none placeholder:text-[#9ca3af] focus:border-[#dc2626]" />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-normal text-[#667080]">⌘ K</span>
            </div>
            <button type="button" onClick={() => onToast?.('info', 'Hiện chưa có thông báo hệ thống mới.')} aria-label="Thông báo" className="relative rounded-lg p-1.5 text-[#202631] transition hover:bg-slate-100">
              <Bell className="h-5 w-5" />
              <span className="absolute right-1 top-1 h-[7px] w-[7px] rounded-full border border-white bg-[#dc2626]" />
            </button>
            <div className="h-7 w-px bg-[#e7e9ed]" />
            <div className="relative">
              <button type="button" aria-expanded={isUserMenuOpen} onClick={() => setIsUserMenuOpen((open) => !open)} className="flex items-center gap-2.5 rounded-lg py-1 text-left hover:bg-slate-50">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#202631] text-sm font-semibold text-white">{avatarInitial}</span>
                <span className="hidden leading-tight sm:block"><span className="block text-[13px] font-semibold text-[#202631]">{displayName}</span><span className="block text-[11px] text-[#667080]">Quản trị viên</span></span>
                <ChevronDown className="hidden h-4 w-4 text-[#667080] sm:block" />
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
