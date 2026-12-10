import { useAuth } from '@/context/AuthContext';
import AdminLayout from '@/layouts/AdminLayout';
import BookingManagementWorkspace from '@/features/staff/components/BookingManagementWorkspace';
import useStaffBookings from '@/features/staff/hooks/useStaffBookings';
import {
  canPerformCounterActions,
  isAdminRole,
} from '@/features/staff/utils/staffBookingFormat';

/** Trang Quản lý đặt vé (chế độ chỉ xem + lọc theo rạp) dành cho Quản trị viên. */
export default function AdminBookingListPage() {
  const { user } = useAuth();
  const isAdmin = isAdminRole(user);
  const canCounter = canPerformCounterActions(user);
  const bookingsState = useStaffBookings({ isAdmin });

  return (
    <AdminLayout
      activeNavKey="bookings"
      breadcrumbs={[{ label: 'Quản lý đặt vé' }, { label: 'Danh sách đặt vé' }]}
      onNotificationClick={() =>
        bookingsState.showToast('info', 'Hiện chưa có thông báo mới từ hệ thống đặt vé.')
      }
    >
      <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        <BookingManagementWorkspace
          bookingsState={bookingsState}
          isAdmin={isAdmin}
          canCounter={canCounter}
        />
      </main>
    </AdminLayout>
  );
}
