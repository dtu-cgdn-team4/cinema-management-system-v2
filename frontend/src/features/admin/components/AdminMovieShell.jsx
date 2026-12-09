import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import AdminSidebar from './AdminSidebar';

/**
 * Khung giao diện quản trị dùng chung cho các trang Thêm / Chỉnh sửa phim,
 * sử dụng thanh AdminSidebar dùng chung của phân hệ quản trị.
 */
export default function AdminMovieShell({ breadcrumbLabel, onToast, children }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const displayName = user?.fullName || user?.username || 'Quản trị viên';
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'A';

  return (
    <div className="min-h-screen bg-[#F5F6F8] font-sans text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-30 w-52 overflow-y-auto lg:w-56">
        <AdminSidebar activeKey="movies" onToast={onToast} />
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col pl-52 lg:pl-56">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 lg:px-8">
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
