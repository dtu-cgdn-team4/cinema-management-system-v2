/**
 * Xác định đường dẫn chuyển hướng sau khi đăng nhập thành công dựa theo vai trò tài khoản.
 * ADMIN -> /admin/movies, STAFF/NHAN_VIEN -> /staff/bookings, khách hàng -> /.
 */
export function getPostLoginRedirectPath(user, requestedPath) {
  const role = user?.roleCode || user?.role;
  const defaultPath =
    role === 'ADMIN'
      ? '/admin/movies'
      : role === 'STAFF' || role === 'NHAN_VIEN'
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
    return requestedPath;
  }

  return defaultPath;
}
