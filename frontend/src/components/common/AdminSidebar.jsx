import {
  Armchair,
  BadgeDollarSign,
  ChartNoAxesCombined,
  Clapperboard,
  ContactRound,
  HelpCircle,
  LayoutDashboard,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo';

const ADMIN_NAV_ITEMS = [
  { key: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, path: '/admin/dashboard' },
  { key: 'movies', label: 'Phim', icon: Clapperboard, path: '/admin/movies' },
  { key: 'ticket-prices', label: 'Giá vé', icon: BadgeDollarSign, path: '/admin/ticket-prices' },
  { key: 'bookings', label: 'Đặt vé', icon: Ticket, path: '/admin/bookings' },
  { key: 'promotions', label: 'Khuyến mãi', icon: Ticket, path: '/admin/promotions' },
  { key: 'rooms', label: 'Phòng chiếu', icon: Armchair, path: '/admin/rooms' },
  { key: 'members', label: 'Thành viên', icon: Users, path: '/admin/members' },
  { key: 'employees', label: 'Nhân viên', icon: ContactRound, path: '/admin/employees' },
  { key: 'reports', label: 'Thống kê', icon: ChartNoAxesCombined, path: '/admin/reports/movies' },
];

function getActiveNavKey(pathname) {
  return ADMIN_NAV_ITEMS
    .filter((item) => item.path && (pathname === item.path || pathname.startsWith(`${item.path}/`)))
    .sort((left, right) => right.path.length - left.path.length)[0]?.key;
}

export default function AdminSidebar({ activeKey, isMobile = false, onClose }) {
  return (
    <>
      <div>
        <div className="flex h-16 items-center justify-between gap-2 border-b border-white/10 px-4">
          <BrandLogo className="min-w-0 shrink-0 text-white" />
          {isMobile && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng menu quản trị"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white md:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="px-3 py-5">
          <p className="px-3 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            Không gian quản trị
          </p>
          <nav className="mt-3 space-y-1" aria-label="Menu quản trị">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === activeKey;
              const className = `flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition ${
                isActive
                  ? 'bg-[#E11D48] font-semibold text-white'
                  : item.path
                    ? 'text-slate-400 hover:bg-white/5 hover:text-white'
                    : 'cursor-not-allowed text-slate-600'
              }`;

              const content = (
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
              );
              return item.path ? (
                <Link
                  key={item.key}
                  to={item.path}
                  onClick={onClose}
                  aria-current={isActive ? 'page' : undefined}
                  className={`${className} cursor-pointer`}
                >
                  {content}
                </Link>
              ) : (
                <button
                  key={item.key}
                  type="button"
                  disabled
                  title="Chưa có trang quản trị cho mục này"
                  className={className}
                >
                  {content}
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
        <p className="mt-1 pl-4 text-[10px] text-slate-500">Galaxy Admin</p>
      </div>
    </>
  );
}

AdminSidebar.navigationItems = ADMIN_NAV_ITEMS;
AdminSidebar.getActiveNavKey = getActiveNavKey;

export function AdminMobileSidebar({ isOpen, activeKey, onClose }) {
  if (!isOpen) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Đóng menu quản trị"
        onClick={onClose}
        className="fixed inset-0 z-40 cursor-default bg-black/50 md:hidden"
      />
      <aside className="fixed inset-y-0 left-0 z-50 flex h-full w-52 flex-col justify-between overflow-y-auto bg-[#14151A] text-slate-300 shadow-xl md:hidden">
        <AdminSidebar
          activeKey={activeKey}
          isMobile
          onClose={onClose}
        />
      </aside>
    </>
  );
}
