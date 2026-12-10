import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Armchair,
  Bell,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  ContactRound,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Ticket,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import useStaffBookings from '../hooks/useStaffBookings';
import { canPerformCounterActions, isAdminRole } from '../utils/staffBookingFormat';
import BookingManagementWorkspace from '../components/BookingManagementWorkspace';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { key: 'movies', label: 'Phim', icon: Clapperboard },
  { key: 'bookings', label: 'Đặt vé', icon: Ticket, active: true },
  { key: 'rooms', label: 'Phòng chiếu', icon: Armchair },
  { key: 'members', label: 'Thành viên', icon: Users },
  { key: 'staff', label: 'Nhân viên', icon: ContactRound },
  { key: 'stats', label: 'Thống kê', icon: ChartNoAxesCombined },
];

/**
 * Trang Quản lý đặt vé cho Nhân viên quầy vé (Mục 6.10.1.1 & 6.10.1.2).
 * Khớp giao diện Figma 2129:2518 và nối trực tiếp API Backend /api/v1/staff/bookings.
 */
export default function StaffBookingListPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const searchInputRef = useRef(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const isAdmin = isAdminRole(user);
  const canCounter = canPerformCounterActions(user);
  const bookingsState = useStaffBookings({ isAdmin });

  const displayName = user?.fullName || user?.username || 'Nhân viên quầy vé';
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'N';
  const roleSubtitle = isAdmin ? 'Quản trị viên' : 'Nhân viên quầy vé';

  const handleNavClick = (item) => {
    if (item.active) return;
    if (item.key === 'movies' && isAdmin) {
      navigate('/admin/movies');
      return;
    }
    bookingsState.showToast(
      'info',
      `Phân hệ "${item.label}" thuộc phạm vi task khác hoặc chỉ dành cho quản trị viên.`,
    );
  };

  return (
    <div className="flex min-h-screen bg-[#f5f6f8] font-sans text-[#202631]">
      {/* Sidebar trái khớp Figma Galaxy Cinema Management (#171a21) */}
      <aside className="flex w-52 shrink-0 flex-col justify-between bg-[#171a21] text-slate-300">
        <div>
          <div className="flex items-center gap-2.5 border-b border-[#262b36] px-4 py-4">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#dc2626] text-white">
              <Clapperboard className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[15px] leading-tight font-bold tracking-wide text-white">GALAXY</p>
              <p className="truncate text-[9px] font-medium tracking-wider text-[#9ca3af] uppercase">
                Cinema Management
              </p>
            </div>
          </div>

          <div className="px-3 py-5">
            <p className="px-2 text-[11px] font-semibold tracking-wide text-[#6b7280] uppercase">
              Không gian quản trị
            </p>
            <nav className="mt-3 space-y-1.5" aria-label="Menu quầy vé">
              {NAV_ITEMS.map((item) => {
                const IconComponent = item.icon;
                const isActive = Boolean(item.active);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className={`flex h-11 w-full items-center justify-between rounded-lg px-3 text-left text-[14px] transition ${
                      isActive
                        ? 'bg-[#dc2626] font-semibold text-white'
                        : 'font-medium text-[#cbd5e1] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <IconComponent className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.key === 'bookings' && (
                      <span className="text-[12px] font-semibold text-[#fee2e2]">
                        {bookingsState.counts.all}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="border-t border-[#262b36] px-4 py-4">
          <div className="flex items-center gap-2 text-[12px] font-medium text-[#9ca3af]">
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span>Trung tâm hỗ trợ</span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] whitespace-nowrap text-[#9ca3af]">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22c55e]" />
            <span>Hệ thống hoạt động ổn định</span>
          </div>
          <p className="mt-1.5 text-[11px] text-[#6b7280]">Galaxy Admin v2.4</p>
        </div>
      </aside>

      {/* Vùng nội dung chính */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="flex h-[72px] items-center justify-between border-b border-[#e7e9ed] bg-white px-8">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px]">
            <span className="font-medium text-[#667080]">Quản lý đặt vé</span>
            <ChevronRight className="h-3.5 w-3.5 text-[#9ca3af]" />
            <span className="font-semibold text-[#202631]">Danh sách đặt vé</span>
          </nav>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => searchInputRef.current?.focus()}
              className="hidden h-10 w-[264px] items-center justify-between rounded-lg border border-[#e7e9ed] bg-[#f8fafc] px-3 text-[13px] text-[#9ca3af] transition hover:border-slate-300 md:flex"
            >
              <span>Tìm kiếm hệ thống...</span>
              <span className="text-[12px] font-medium">⌘K</span>
            </button>

            <button
              type="button"
              aria-label="Thông báo"
              onClick={() =>
                bookingsState.showToast('info', 'Hiện chưa có thông báo mới từ quầy vé.')
              }
              className="relative rounded-lg p-2 text-[#374151] transition hover:bg-slate-100"
            >
              <Bell className="h-5 w-5" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#dc2626]" />
            </button>

            <div className="h-7 w-px bg-[#e7e9ed]" />

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsUserMenuOpen((prev) => !prev)}
                className="flex items-center gap-2.5 rounded-lg py-1 pr-1 text-left transition hover:bg-slate-50"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#202631] text-[15px] font-semibold text-white">
                  {avatarInitial}
                </div>
                <div className="leading-tight">
                  <p className="text-[13px] font-semibold text-[#202631]">{displayName}</p>
                  <p className="text-[11px] text-[#667080]">{roleSubtitle}</p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#64748b]" />
              </button>

              {isUserMenuOpen && (
                <div className="absolute right-0 z-30 mt-2 w-44 rounded-xl border border-[#e7e9ed] bg-white p-1.5 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      logout();
                      navigate('/login', { replace: true });
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#dc2626] transition hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Nội dung danh sách đặt vé */}
        <main className="flex-1 px-8 py-6">
          <BookingManagementWorkspace
            bookingsState={bookingsState}
            isAdmin={isAdmin}
            canCounter={canCounter}
            searchInputRef={searchInputRef}
          />
        </main>
      </div>
    </div>
  );
}
