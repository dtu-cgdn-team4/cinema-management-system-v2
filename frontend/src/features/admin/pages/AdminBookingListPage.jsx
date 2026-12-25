import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import AdminLayout from '@/layouts/AdminLayout';
import AdminReprintAlertsPanel from '@/features/admin/components/AdminReprintAlertsPanel';
import { fetchAdminReprintLogs } from '@/features/staff/api/staffBookingApi';
import BookingManagementWorkspace from '@/features/staff/components/BookingManagementWorkspace';
import useStaffBookings from '@/features/staff/hooks/useStaffBookings';
import {
  canPerformCounterActions,
  isAdminRole,
} from '@/features/staff/utils/staffBookingFormat';

const DEFAULT_ALERT_COUNTS = { totalReprints: 0, unverifiedAlerts: 0, flaggedStaffToday: 0 };

/** Trang Quản lý đặt vé + Cảnh báo & lịch sử in lại vé dành cho Quản trị viên. */
export default function AdminBookingListPage() {
  const { user } = useAuth();
  const isAdmin = isAdminRole(user);
  const canCounter = canPerformCounterActions(user);
  const bookingsState = useStaffBookings({ isAdmin });

  const [activeTab, setActiveTab] = useState('bookings');
  const [onlyAlerts, setOnlyAlerts] = useState(false);
  const [alertCounts, setAlertCounts] = useState(DEFAULT_ALERT_COUNTS);

  useEffect(() => {
    if (!isAdmin) return undefined;
    let active = true;
    fetchAdminReprintLogs({ page: 0, size: 1 })
      .then((data) => {
        if (active && data?.counts) setAlertCounts(data.counts);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const handleOpenAlertsTab = useCallback((filterOnlyAlerts = true) => {
    setOnlyAlerts(filterOnlyAlerts);
    setActiveTab('reprints');
  }, []);

  const handleNotificationClick = useCallback(() => {
    if (alertCounts.unverifiedAlerts > 0) {
      handleOpenAlertsTab(true);
      return;
    }
    bookingsState.showToast('info', 'Hiện chưa có cảnh báo in lại vé bất thường mới.');
  }, [alertCounts.unverifiedAlerts, handleOpenAlertsTab, bookingsState]);

  return (
    <AdminLayout
      activeNavKey="bookings"
      breadcrumbs={[
        { label: 'Quản lý đặt vé' },
        { label: activeTab === 'reprints' ? 'Lịch sử in lại & Cảnh báo' : 'Danh sách đặt vé' },
      ]}
      onNotificationClick={handleNotificationClick}
    >
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-5 sm:px-6 md:overflow-hidden lg:px-8">
        {isAdmin && alertCounts.unverifiedAlerts > 0 && activeTab !== 'reprints' && (
          <div
            role="alert"
            className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fca5a5] bg-[#fef2f2] px-4 py-3 text-[13px] text-[#991b1b]"
          >
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="h-5 w-5 shrink-0 text-[#dc2626]" aria-hidden="true" />
              <span>
                <strong>Cảnh báo in lại vé bất thường:</strong> có{' '}
                <strong>{alertCounts.unverifiedAlerts}</strong> lượt chưa xác minh
                {alertCounts.flaggedStaffToday > 0 && (
                  <>
                    {' '}
                    (<strong>{alertCounts.flaggedStaffToday}</strong> nhân viên vượt ngưỡng hôm nay)
                  </>
                )}
                .
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleOpenAlertsTab(true)}
              className="h-9 rounded-lg bg-[#dc2626] px-3.5 text-[12px] font-semibold text-white transition hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626]"
            >
              Xem cảnh báo ngay
            </button>
          </div>
        )}

        {isAdmin && (
          <div
            role="tablist"
            aria-label="Phân mục quản lý đặt vé"
            className="mb-4 flex shrink-0 flex-wrap items-center gap-2 border-b border-[#e7e9ed]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bookings'}
              onClick={() => setActiveTab('bookings')}
              className={`border-b-2 px-4 py-2.5 text-[14px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] ${
                activeTab === 'bookings'
                  ? 'border-[#dc2626] text-[#b91c1c]'
                  : 'border-transparent text-[#475569] hover:text-[#202631]'
              }`}
            >
              Danh sách đặt vé
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reprints'}
              onClick={() => setActiveTab('reprints')}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[14px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] ${
                activeTab === 'reprints'
                  ? 'border-[#dc2626] text-[#b91c1c]'
                  : 'border-transparent text-[#475569] hover:text-[#202631]'
              }`}
            >
              <span>Lịch sử in lại &amp; Cảnh báo</span>
              {alertCounts.unverifiedAlerts > 0 && (
                <span className="rounded-full bg-[#dc2626] px-2 py-0.5 text-[11px] font-bold text-white">
                  {alertCounts.unverifiedAlerts}
                </span>
              )}
            </button>
          </div>
        )}

        {activeTab === 'reprints' && isAdmin ? (
          <>
            <div className="flex shrink-0 flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-[24px] font-bold tracking-tight text-[#202631]">
                    Lịch sử in lại &amp; Cảnh báo
                  </h1>
                  <span className="rounded-[6px] bg-[#eef2f6] px-2.5 py-1 text-[12px] font-semibold text-[#475569]">
                    {alertCounts.totalReprints ?? 0} lượt ghi nhận
                  </span>
                </div>
                <p className="mt-1 text-[14px] text-[#475569]">
                  Giám sát toàn bộ thao tác in lại vé, đối chiếu với chủ vé và xác minh cảnh báo bất thường
                </p>
              </div>
              {bookingsState.toast && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`rounded-lg border px-4 py-2.5 text-[13px] font-semibold ${
                    bookingsState.toast.type === 'success'
                      ? 'border-[#86efac] bg-[#dcfce7] text-[#15803d]'
                      : 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]'
                  }`}
                >
                  {bookingsState.toast.message}
                </div>
              )}
            </div>

            <AdminReprintAlertsPanel
              cinemas={bookingsState.cinemas}
              alertCounts={alertCounts}
              onlyAlerts={onlyAlerts}
              onOnlyAlertsChange={setOnlyAlerts}
              onCountsChange={setAlertCounts}
              onShowToast={bookingsState.showToast}
            />
          </>
        ) : (
          <BookingManagementWorkspace
            bookingsState={bookingsState}
            isAdmin={isAdmin}
            canCounter={canCounter}
          />
        )}
      </main>
    </AdminLayout>
  );
}
