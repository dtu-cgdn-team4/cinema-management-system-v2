import { useNavigate } from 'react-router-dom';
import {
  Armchair,
  ChartNoAxesCombined,
  Clapperboard,
  ContactRound,
  HelpCircle,
  LayoutDashboard,
  Ticket,
  Users,
  X,
} from 'lucide-react';

const ADMIN_NAV_ITEMS = [
  { key: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { key: 'movies', label: 'Phim', icon: Clapperboard, path: '/admin/movies' },
  { key: 'bookings', label: 'Đặt vé', icon: Ticket, path: '/staff/bookings' },
  { key: 'rooms', label: 'Phòng chiếu', icon: Armchair },
  { key: 'members', label: 'Thành viên', icon: Users },
  { key: 'staff', label: 'Nhân viên', icon: ContactRound, path: '/admin/employees' },
  { key: 'stats', label: 'Thống kê', icon: ChartNoAxesCombined, path: '/admin/reports/movies' },
];

export default function AdminSidebar({
  activeKey = 'movies',
  movieCount = 0,
  showZeroMovieCount = false,
  onToast,
  onClose,
}) {
  const navigate = useNavigate();

  const handleClick = (item) => {
    onClose?.();
    if (item.key === activeKey) return;
    if (item.path) {
      navigate(item.path);
    } else {
      onToast?.('info', `Phân hệ "${item.label}" thuộc phạm vi task khác.`);
    }
  };

  return (
    <div className="flex h-full flex-col justify-between bg-[#14151A] text-slate-300">
      <div>
        {/* Thương hiệu */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E11D48] text-white shadow-sm">
              <Clapperboard className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold tracking-wider text-white">GALAXY</p>
              <p className="truncate text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                Cinema Management
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng menu"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Menu điều hướng */}
        <div className="px-3 py-5">
          <p className="px-3 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            Không gian quản trị
          </p>
          <nav className="mt-3 space-y-1" aria-label="Menu quản trị">
            {ADMIN_NAV_ITEMS.map((item) => {
              const IconComponent = item.icon;
              const isActive = item.key === activeKey;
              const shouldShowBadge = item.key === 'movies' && (showZeroMovieCount || movieCount > 0);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleClick(item)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition ${
                    isActive
                      ? 'bg-[#E11D48] font-semibold text-white shadow-xs'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <IconComponent className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {shouldShowBadge && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {movieCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Chân sidebar */}
      <div className="border-t border-white/10 p-4 text-xs text-slate-400">
        <div className="flex items-center gap-2 text-slate-300">
          <HelpCircle className="h-4 w-4 shrink-0 text-slate-400" />
          <span>Trung tâm hỗ trợ</span>
        </div>
        <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
          <span>Hệ thống hoạt động ổn định</span>
        </div>
        <p className="mt-1 pl-4 text-[10px] text-slate-500">Galaxy Admin</p>
      </div>
    </div>
  );
}
