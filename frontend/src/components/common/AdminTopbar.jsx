import { useEffect, useState } from 'react';
import { Bell, ChevronDown, ChevronRight, LogOut, Menu } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

export default function AdminTopbar({
  breadcrumbs,
  onMenuOpen,
  onEscape,
  isMobileMenuOpen = false,
  onNotificationClick,
}) {
  const { user, logout } = useAuth();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const displayName = user?.fullName || user?.username || 'Quản trị viên';
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'A';

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onEscape?.();
        setIsUserMenuOpen(false);
        setIsNotificationOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onEscape]);

  const handleNotificationClick = () => {
    if (onNotificationClick) {
      onNotificationClick();
      return;
    }
    setIsNotificationOpen((open) => !open);
  };

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onMenuOpen}
          aria-label="Mở menu quản trị"
          aria-expanded={isMobileMenuOpen}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-100 md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <nav className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-500" aria-label="Breadcrumb">
          {breadcrumbs.map((item, index) => (
            <span key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
              {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
              {index < breadcrumbs.length - 1 ? (
                item.to ? (
                  <Link to={item.to} className="hidden truncate font-medium transition hover:text-slate-900 sm:inline">
                    {item.label}
                  </Link>
                ) : (
                  <span className="truncate font-medium text-slate-500">{item.label}</span>
                )
              ) : (
                <span className="truncate font-semibold text-slate-900">{item.label}</span>
              )}
            </span>
          ))}
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-3.5">
        <div className="relative">
          <button
            type="button"
            onClick={handleNotificationClick}
            aria-label="Thông báo"
            aria-expanded={isNotificationOpen}
            className="relative rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-1.5 top-1.5 h-[7px] w-[7px] rounded-full border border-white bg-[#dc2626]" />
          </button>
          {isNotificationOpen && (
            <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-lg">
              Chưa có thông báo mới.
            </div>
          )}
        </div>

        <div className="relative border-l border-slate-200 pl-3.5">
          <button
            type="button"
            aria-expanded={isUserMenuOpen}
            onClick={() => setIsUserMenuOpen((open) => !open)}
            className="flex items-center gap-2.5 rounded-lg py-1 pr-1 text-left transition hover:bg-slate-50"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-900 text-xs font-bold text-white">
              {avatarInitial}
            </span>
            <span className="hidden leading-tight sm:block">
              <span className="block text-xs font-bold text-slate-900">{displayName}</span>
              <span className="block text-[11px] text-slate-500">Quản trị viên</span>
            </span>
            <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" />
          </button>
          {isUserMenuOpen && (
            <div className="absolute right-0 z-30 mt-2 w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Đăng xuất
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
