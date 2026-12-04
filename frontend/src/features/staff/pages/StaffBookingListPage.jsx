import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Armchair,
  Bell,
  ChartNoAxesCombined,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  ContactRound,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  QrCode,
  Search,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import useStaffBookings from '../hooks/useStaffBookings';
import { STATUS_FILTER_OPTIONS } from '../utils/staffBookingFormat';
import QrScannerModal from '../components/QrScannerModal';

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
  const filterRef = useRef(null);

  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const {
    keywordInput,
    statusFilter,
    items,
    counts,
    totalElements,
    isLoading,
    loadError,
    isQrModalOpen,
    previewDetail,
    toast,
    setIsQrModalOpen,
    showToast,
    handleKeywordChange,
    handleStatusChange,
    resetFilters,
    closePreview,
    handleQrScanCode,
  } = useStaffBookings();

  // Phím tắt Cmd/Ctrl + K để focus nhanh vào ô tìm kiếm mã đặt vé / SĐT
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Đóng dropdown lọc trạng thái khi click ra ngoài
  useEffect(() => {
    if (!isStatusMenuOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setIsStatusMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isStatusMenuOpen]);

  const role = user?.roleCode || user?.role;
  const isAdmin = role === 'ADMIN';
  const displayName = user?.fullName || user?.username || 'Nhân viên quầy vé';
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'N';
  const roleSubtitle = isAdmin ? 'Quản trị viên' : 'Nhân viên quầy vé';

  const currentStatusOption =
    STATUS_FILTER_OPTIONS.find((opt) => opt.key === statusFilter) ?? STATUS_FILTER_OPTIONS[0];
  const hasSearchOrFilter = Boolean(keywordInput.trim()) || statusFilter !== 'ALL';
  const summaryPillText = hasSearchOrFilter
    ? `${totalElements} kết quả`
    : `${counts.today} vé hôm nay`;

  const handleNavClick = (item) => {
    if (item.active) return;
    if (item.key === 'movies' && isAdmin) {
      navigate('/admin/movies');
      return;
    }
    showToast('info', `Phân hệ "${item.label}" thuộc phạm vi task khác hoặc chỉ dành cho quản trị viên.`);
  };

  const handleFallbackPhoneSearch = () => {
    setIsQrModalOpen(false);
    window.setTimeout(() => searchInputRef.current?.focus(), 60);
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
                        {counts.all}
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
              onClick={() => showToast('info', 'Hiện chưa có thông báo mới từ quầy vé.')}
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
          {/* Tiêu đề & Toast thông báo */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-[24px] font-bold tracking-tight text-[#202631]">
                  Quản lý đặt vé
                </h1>
                <span className="rounded-[6px] bg-[#eef2f6] px-2.5 py-1 text-[12px] font-semibold text-[#475569]">
                  {summaryPillText}
                </span>
              </div>
              <p className="mt-1 text-[14px] text-[#667080]">
                Tra cứu vé đặt trực tuyến và xuất vé in cho khách hàng
              </p>
            </div>

            {toast && (
              <div
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-2.5 rounded-lg border px-4 py-2.5 text-[13px] font-semibold shadow-xs ${
                  toast.type === 'success'
                    ? 'border-[#86efac] bg-[#dcfce7] text-[#15803d]'
                    : toast.type === 'error'
                      ? 'border-[#fecaca] bg-[#fef2f2] text-[#dc2626]'
                      : 'border-sky-200 bg-sky-50 text-sky-800'
                }`}
              >
                {toast.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{toast.message}</span>
              </div>
            )}
          </div>

          {/* Card bảng chính */}
          <section className="mt-6 overflow-visible rounded-xl border border-[#e7e9ed] bg-white">
            {/* Thanh tìm kiếm + nút Quét mã QR + Dropdown lọc trạng thái */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                <div className="relative min-w-[260px] flex-1 max-w-[560px]">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={keywordInput}
                    onChange={(e) => handleKeywordChange(e.target.value)}
                    placeholder="Nhập mã đặt vé hoặc số điện thoại khách hàng..."
                    aria-label="Tìm kiếm theo mã đặt vé hoặc số điện thoại"
                    className={`h-10 w-full rounded-lg border bg-white pr-9 pl-10 text-[13px] text-[#202631] placeholder:text-[#9ca3af] focus:outline-none ${
                      keywordInput
                        ? 'border-[#dc2626]'
                        : 'border-[#d1d5db] focus:border-[#dc2626]'
                    }`}
                  />
                  {keywordInput && (
                    <button
                      type="button"
                      onClick={() => handleKeywordChange('')}
                      aria-label="Xóa từ khóa tìm kiếm"
                      className="absolute top-1/2 right-2.5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-[#64748b] transition hover:bg-slate-200 hover:text-[#202631]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsQrModalOpen(true)}
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#dc2626] px-4 text-[14px] font-semibold text-white transition hover:bg-red-700"
                >
                  <QrCode className="h-4 w-4" />
                  <span>Quét mã QR</span>
                </button>
              </div>

              {/* Bộ lọc trạng thái dropdown khớp Figma 2179:3498 */}
              <div ref={filterRef} className="relative">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={isStatusMenuOpen}
                  onClick={() => setIsStatusMenuOpen((prev) => !prev)}
                  className={`flex h-10 w-[212px] items-center justify-between rounded-lg border bg-white px-3.5 text-[13px] font-medium text-[#374151] transition ${
                    isStatusMenuOpen ? 'border-[#dc2626]' : 'border-[#d1d5db] hover:border-slate-400'
                  }`}
                >
                  <span>{currentStatusOption.label}</span>
                  <ChevronDown className="h-4 w-4 text-[#6b7280]" />
                </button>

                {isStatusMenuOpen && (
                  <ul
                    role="listbox"
                    aria-label="Lọc theo trạng thái vé"
                    className="absolute right-0 z-30 mt-1.5 w-[212px] overflow-hidden rounded-xl border border-[#e7e9ed] bg-white py-1 shadow-xl"
                  >
                    {STATUS_FILTER_OPTIONS.map((option) => {
                      const selected = option.key === statusFilter;
                      return (
                        <li key={option.key}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              handleStatusChange(option.key);
                              setIsStatusMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-[13px] transition hover:bg-slate-50 ${
                              selected ? 'font-semibold text-[#dc2626]' : 'font-medium text-[#374151]'
                            }`}
                          >
                            <span>{option.label}</span>
                            {selected && <Check className="h-4 w-4 text-[#dc2626]" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            <div className="border-t border-[#e7e9ed] px-5 py-10 text-center">
              {isLoading ? (
                <p className="text-sm text-[#667080]">Đang tra cứu dữ liệu đặt vé...</p>
              ) : loadError ? (
                <p className="text-sm text-[#dc2626]">{loadError}</p>
              ) : totalElements === 0 ? (
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-[#202631]">
                    Không tìm thấy vé đặt phù hợp
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex h-9 items-center rounded-lg bg-[#dc2626] px-4 text-[13px] font-semibold text-white transition hover:bg-red-700"
                  >
                    Xóa tìm kiếm &amp; Lọc
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-[#374151]">
                    Tìm thấy {totalElements} vé đặt ({items.length} dòng ở trang đầu).
                  </p>
                  {previewDetail && (
                    <div className="mx-auto inline-flex items-center gap-3 rounded-lg border border-[#86efac] bg-[#dcfce7]/60 px-4 py-2 text-xs font-medium text-[#15803d]">
                      <span>
                        Mã QR hợp lệ: {previewDetail.bookingCode} ({previewDetail.customer?.name})
                      </span>
                      <button
                        type="button"
                        onClick={closePreview}
                        className="underline hover:text-[#166534]"
                      >
                        Đóng
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </main>
      </div>

      <QrScannerModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        onScanCode={handleQrScanCode}
        onFallbackPhoneSearch={handleFallbackPhoneSearch}
      />
    </div>
  );
}
