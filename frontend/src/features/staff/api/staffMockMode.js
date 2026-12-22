/** Mặc định dùng dữ liệu mẫu trong Vite dev; đặt VITE_USE_STAFF_MOCK_API=false để gọi backend thật. */
export const isStaffMockEnabled = () =>
  import.meta.env.VITE_USE_STAFF_MOCK_API === 'true' ||
  (import.meta.env.VITE_USE_STAFF_MOCK_API !== 'false' && import.meta.env.DEV);
