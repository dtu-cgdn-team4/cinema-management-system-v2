import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import AdminSidebar, { AdminMobileSidebar } from '@/components/common/AdminSidebar';
import AdminTopbar from '@/components/common/AdminTopbar';

export default function AdminLayout({
  children,
  activeNavKey,
  employeeCount,
  breadcrumbs,
  onNotificationClick,
}) {
  const location = useLocation();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const activeKey = activeNavKey ?? AdminSidebar.getActiveNavKey(location.pathname);
  const activeItem = AdminSidebar.navigationItems.find((item) => item.key === activeKey);
  const breadcrumbItems = breadcrumbs?.length ? breadcrumbs : activeItem ? [{ label: activeItem.label }] : [];

  return (
    <div className="flex h-screen min-h-0 overflow-hidden bg-[#F5F6F8] font-sans text-slate-900">
      <aside className="hidden h-full w-52 shrink-0 flex-col justify-between overflow-hidden bg-[#14151A] text-slate-300 lg:w-56 md:flex">
        <AdminSidebar activeKey={activeKey} employeeCount={employeeCount} />
      </aside>

      <AdminMobileSidebar
        isOpen={isMobileSidebarOpen}
        activeKey={activeKey}
        employeeCount={employeeCount}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <AdminTopbar
          breadcrumbs={breadcrumbItems}
          onMenuOpen={() => setIsMobileSidebarOpen(true)}
          onEscape={() => setIsMobileSidebarOpen(false)}
          isMobileMenuOpen={isMobileSidebarOpen}
          onNotificationClick={onNotificationClick}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {children ?? <Outlet />}
        </div>
      </div>
    </div>
  );
}
