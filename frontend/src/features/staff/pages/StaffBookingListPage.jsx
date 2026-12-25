import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import useStaffBookings from '../hooks/useStaffBookings';
import { canPerformCounterActions, isAdminRole } from '../utils/staffBookingFormat';
import BookingManagementWorkspace from '../components/BookingManagementWorkspace';
import StaffTopbar from '../components/StaffTopbar';
import StaffSidebar, { StaffMobileSidebar } from '../components/StaffSidebar';

/**
 * Trang Quản lý đặt vé cho Nhân viên quầy vé (Mục 6.10.1.1 & 6.10.1.2).
 * Khớp giao diện Figma 2129:2518 và nối trực tiếp API Backend /api/v1/staff/bookings.
 */
export default function StaffBookingListPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const searchInputRef = useRef(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isAdmin = isAdminRole(user);
  const canCounter = canPerformCounterActions(user);
  const bookingsState = useStaffBookings({ isAdmin });

  useEffect(() => {
    if (searchParams.get('mode') !== 'lookup') return undefined;
    const focusTimer = window.setTimeout(() => searchInputRef.current?.focus(), 0);
    return () => window.clearTimeout(focusTimer);
  }, [searchParams]);


  return (
    <div className="flex h-screen min-h-0 overflow-hidden bg-[#f5f6f8] font-sans text-[#202631]">
      <StaffSidebar activeKey="history" />
      <StaffMobileSidebar
        isOpen={isMobileMenuOpen}
        activeKey="history"
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Vùng nội dung chính */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto md:overflow-hidden">
        {/* Topbar */}
        <StaffTopbar
          breadcrumbs={['Quản lý đặt vé', 'Danh sách đặt vé']}
          searchInputRef={searchInputRef}
          onMenuOpen={() => setIsMobileMenuOpen(true)}
          isMobileMenuOpen={isMobileMenuOpen}
          onNotificationClick={() => bookingsState.showToast('info', 'Hiện chưa có thông báo mới từ quầy vé.')}
        />

        {/* Nội dung danh sách đặt vé */}
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-5 sm:px-6 md:overflow-hidden lg:px-8">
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
