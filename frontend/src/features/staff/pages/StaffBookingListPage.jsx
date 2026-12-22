import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import useStaffBookings from '../hooks/useStaffBookings';
import { canPerformCounterActions, isAdminRole } from '../utils/staffBookingFormat';
import BookingManagementWorkspace from '../components/BookingManagementWorkspace';
import StaffTopbar from '../components/StaffTopbar';
import StaffSidebar from '../components/StaffSidebar';
import { isStaffMockEnabled } from '../api/staffMockMode';

/**
 * Trang Quản lý đặt vé cho Nhân viên quầy vé (Mục 6.10.1.1 & 6.10.1.2).
 * Khớp giao diện Figma 2129:2518 và nối trực tiếp API Backend /api/v1/staff/bookings.
 */
export default function StaffBookingListPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const searchInputRef = useRef(null);

  const isAdmin = isAdminRole(user);
  const canCounter = canPerformCounterActions(user);
  const bookingsState = useStaffBookings({ isAdmin });

  useEffect(() => {
    if (searchParams.get('mode') !== 'lookup') return undefined;
    const focusTimer = window.setTimeout(() => searchInputRef.current?.focus(), 0);
    return () => window.clearTimeout(focusTimer);
  }, [searchParams]);


  return (
    <div className="flex min-h-screen bg-[#f5f6f8] font-sans text-[#202631]">
      <StaffSidebar activeKey={searchParams.get('mode') === 'lookup' ? 'lookup' : 'history'} />

      {/* Vùng nội dung chính */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <StaffTopbar
          breadcrumbs={['Quản lý đặt vé', 'Danh sách đặt vé']}
          searchInputRef={searchInputRef}
          onNotificationClick={() => bookingsState.showToast('info', 'Hiện chưa có thông báo mới từ quầy vé.')}
        />

        {/* Nội dung danh sách đặt vé */}
        <main className="flex-1 px-8 py-6">
          {isStaffMockEnabled() && <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">Đang dùng dữ liệu mẫu nhân viên. Các cập nhật chỉ lưu trong trình duyệt.</p>}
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
