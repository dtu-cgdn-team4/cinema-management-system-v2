export const EMPLOYEE_TABS = [
  { key: 'ALL', label: 'Tất cả nhân viên', countKey: 'all' },
  { key: 'WORKING', label: 'Đang làm việc', countKey: 'working' },
  { key: 'RESIGNED', label: 'Đã nghỉ việc', countKey: 'resigned' },
  { key: 'DISABLED', label: 'Tài khoản vô hiệu hóa', countKey: 'disabled' },
];

export const EMPLOYEE_STATUS = {
  WORKING: { label: 'Đang làm việc', className: 'bg-emerald-50 text-emerald-700' },
  RESIGNED: { label: 'Đã nghỉ việc', className: 'bg-slate-100 text-slate-600' },
  DISABLED: { label: 'Đã vô hiệu hóa', className: 'bg-rose-50 text-rose-700' },
};

export function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1);

  const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);
  const result = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) result.push('...');
    result.push(page);
  });
  return result;
}

export function getEmployeeDisplayStatus(employee) {
  if (employee?.trangThaiLamViec === 'DISABLED' || employee?.trangThaiTaiKhoan?.trangThai === 2) {
    return 'DISABLED';
  }
  return employee?.trangThaiLamViec === 'RESIGNED' ? 'RESIGNED' : 'WORKING';
}

export function getInitials(name = '') {
  return name.trim().split(/\s+/).slice(-2).map((part) => part[0]).join('').toUpperCase() || 'NV';
}
