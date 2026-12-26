/**
 * Xác định đường dẫn chuyển hướng sau khi đăng nhập thành công dựa theo vai trò tài khoản.
 * ADMIN -> /admin/movies, STAFF/NHAN_VIEN -> /staff/bookings, khách hàng -> /.
 */
export function getPostLoginRedirectPath(user, requestedPath) {
  const role = user?.roleCode || user?.role;
  const isAdmin = role === 'ADMIN';
  const isStaff = role === 'STAFF' || role === 'NHAN_VIEN';
  const defaultPath = isAdmin
    ? '/admin/movies'
    : isStaff
      ? '/staff/bookings'
      : '/';

  if (
    typeof requestedPath === 'string' &&
    requestedPath.startsWith('/') &&
    !requestedPath.startsWith('//') &&
    requestedPath !== '/' &&
    !requestedPath.startsWith('/dang-nhap') &&
    !requestedPath.startsWith('/login')
  ) {
    const isAdminRoute = requestedPath === '/admin' || requestedPath.startsWith('/admin/');
    const isStaffRoute = requestedPath === '/staff' || requestedPath.startsWith('/staff/');
    if (isAdminRoute && !isAdmin) {
      return defaultPath;
    }
    if (isStaffRoute && !isStaff) {
      return defaultPath;
    }
    return requestedPath;
  }

  return defaultPath;
}
