import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, ChevronRight, LogOut, Menu } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { isAdminRole } from '../utils/staffBookingFormat';

export default function StaffTopbar({
  breadcrumbs,
  searchInputRef,
  onNotificationClick,
  onMenuOpen,
  isMobileMenuOpen = false,
}) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const displayName = user?.fullName || user?.username || 'Nhân viên quầy vé';
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'N';
  const roleSubtitle = isAdminRole(user) ? 'Quản trị viên' : 'Nhân viên quầy vé';

  return (
    <header className="relative z-20 flex h-[72px] shrink-0 items-center justify-between border-b border-[#e7e9ed] bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2.5">
        {onMenuOpen && (
          <button
            type="button"
            onClick={onMenuOpen}
            aria-label="Mở menu nhân viên"
            aria-expanded={isMobileMenuOpen}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e7e9ed] text-[#374151] transition hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[13px]">
          {breadcrumbs.map((item, index) => {
            const isLast = index === breadcrumbs.length - 1;
            return (
              <span key={item} className={`${isLast ? 'flex' : 'hidden sm:flex'} min-w-0 items-center gap-2`}>
                {index > 0 && <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-[#9ca3af] ${isLast ? 'hidden sm:block' : ''}`} />}
                <span className={`truncate ${isLast ? 'font-semibold text-[#202631]' : 'font-medium text-[#667080]'}`}>{item}</span>
              </span>
            );
          })}
        </nav>
      </div>
      <div className="ml-3 flex shrink-0 items-center gap-2 sm:gap-4">
        {searchInputRef && (
          <button type="button" onClick={() => searchInputRef.current?.focus()} className="hidden h-10 w-[264px] items-center justify-between rounded-lg border border-[#e7e9ed] bg-[#f8fafc] px-3 text-[13px] text-[#9ca3af] transition hover:border-slate-300 lg:flex">
            <span>Tìm kiếm hệ thống...</span><span className="text-[12px] font-medium">⌘K</span>
          </button>
        )}
        <button type="button" aria-label="Thông báo" onClick={onNotificationClick} className="relative rounded-lg p-2 text-[#374151] transition hover:bg-slate-100">
          <Bell className="h-5 w-5" /><span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#dc2626]" />
        </button>
        <div className="h-7 w-px bg-[#e7e9ed]" />
        <div className="relative">
          <button type="button" aria-expanded={isUserMenuOpen} onClick={() => setIsUserMenuOpen((open) => !open)} className="flex items-center gap-2.5 rounded-lg py-1 pr-1 text-left transition hover:bg-slate-50">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#202631] text-[15px] font-semibold text-white">{avatarInitial}</div>
            <div className="hidden leading-tight sm:block"><p className="text-[13px] font-semibold text-[#202631]">{displayName}</p><p className="text-[11px] text-[#667080]">{roleSubtitle}</p></div>
            <ChevronDown className="h-3.5 w-3.5 text-[#64748b]" />
          </button>
          {isUserMenuOpen && <div className="absolute right-0 top-full z-30 mt-2 w-44 rounded-xl border border-[#e7e9ed] bg-white p-1.5 shadow-lg"><button type="button" onClick={() => { setIsUserMenuOpen(false); logout(); navigate('/login', { replace: true }); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#dc2626] transition hover:bg-rose-50"><LogOut className="h-3.5 w-3.5" /><span>Đăng xuất</span></button></div>}
        </div>
      </div>
    </header>
  );
}
