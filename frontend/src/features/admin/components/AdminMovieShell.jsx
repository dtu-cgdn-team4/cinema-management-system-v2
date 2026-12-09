import { useNavigate } from 'react-router-dom';
import {
  Armchair,
  ChartNoAxesCombined,
  ChevronRight,
  Clapperboard,
  ContactRound,
  HelpCircle,
  LayoutDashboard,
  Ticket,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, path: null },
  { key: 'movies', label: 'Phim', icon: Clapperboard, path: '/admin/movies', active: true },
  { key: 'bookings', label: 'Đặt vé', icon: Ticket, path: '/staff/bookings' },
  { key: 'rooms', label: 'Phòng chiếu', icon: Armchair, path: null },
  { key: 'members', label: 'Thành viên', icon: Users, path: null },
  { key: 'staff', label: 'Nhân viên', icon: ContactRound, path: '/admin/employees' },
  { key: 'stats', label: 'Thống kê', icon: ChartNoAxesCombined, path: '/admin/reports/movies' },
];

/**
 * Khung giao diện quản trị dùng chung cho các trang Thêm / Chỉnh sửa phim.
 */
export default function AdminMovieShell({ breadcrumbLabel, children }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const displayName = user?.fullName || user?.username || 'Quản trị viên';
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'A';

  return (
    <div className="min-h-screen bg-[#F5F6F8] font-sans text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-30 flex w-52 flex-col justify-between overflow-y-auto bg-[#14151A] text-slate-300 lg:w-56">
        <div>
          <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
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

          <div className="px-3 py-5">
            <p className="px-3 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              Không gian quản trị
            </p>
            <nav className="mt-3 space-y-1" aria-label="Menu quản trị">
              {NAV_ITEMS.map((item) => {
                const IconComponent = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => item.path && navigate(item.path)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition ${
                      item.active
                        ? 'bg-[#E11D48] font-semibold text-white shadow-xs'
                        : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <IconComponent className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="border-t border-white/10 p-4 text-xs text-slate-400">
          <div className="flex items-center gap-2 text-slate-300">
            <HelpCircle className="h-4 w-4 shrink-0 text-slate-400" />
            <span>Trung tâm hỗ trợ</span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
            <span>Hệ thống hoạt động ổn định</span>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col pl-52 lg:pl-56">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6 lg:px-8">
          <nav className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <button
              type="button"
              onClick={() => navigate('/admin/movies')}
              className="transition hover:text-slate-900"
            >
              Quản lý phim
            </button>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-semibold text-slate-900">{breadcrumbLabel}</span>
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
              {avatarInitial}
            </div>
            <div className="leading-tight">
              <p className="text-xs font-bold text-slate-900">{displayName}</p>
              <p className="text-[11px] text-slate-500">Quản trị viên</p>
            </div>
          </div>
        </header>

        <main className="flex-1 px-6 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
