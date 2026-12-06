// Cache lazy-load cho client admin gốc (/api/admin/employees) và module apiClient (/api/v1)
let rootAdminClient;
let apiModulePromise;

function getApiModule() {
  if (!apiModulePromise) apiModulePromise = import('@/services/apiClient');
  return apiModulePromise;
}

/**
 * Tạo hoặc lấy axios client dùng riêng cho các endpoint danh sách/chi tiết nhân viên
 * (nằm ở /api/admin/employees thay vì /api/v1/admin/employees).
 */
async function getRootAdminClient() {
  if (rootAdminClient) return rootAdminClient;

  const [{ default: axios }, { API_BASE_URL, applyRefreshInterceptor }] = await Promise.all([
    import('axios'),
    getApiModule(),
  ]);
  const baseURL = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  rootAdminClient = axios.create({ baseURL, withCredentials: true });
  rootAdminClient.interceptors.request.use((config) => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });
  applyRefreshInterceptor(rootAdminClient);
  return rootAdminClient;
}

/** Lấy danh sách nhân viên phân trang theo từ khóa và tab trạng thái. */
export async function fetchEmployees({ page = 0, size = 6, keyword = '', tab = 'ALL' } = {}) {
  return (await getRootAdminClient()).get('/api/admin/employees', {
    params: { page, size, keyword: keyword.trim() || undefined, tab },
  });
}

/** Lấy thông tin chi tiết của một nhân viên theo ID. */
export async function fetchEmployeeDetail(employeeId) {
  return (await getRootAdminClient()).get(`/api/admin/employees/${employeeId}`);
}

/** Đánh dấu nhân viên nghỉ việc (resign). */
export async function resignEmployee(employeeId) {
  return (await getRootAdminClient()).post(`/api/admin/employees/${employeeId}/resign`);
}

/** Vô hiệu hóa tài khoản nhân viên (disable). */
export async function disableEmployee(employeeId) {
  return (await getRootAdminClient()).post(`/api/admin/employees/${employeeId}/disable`);
}

/** Lấy danh sách rạp đang hoạt động từ GET /api/v1/cinemas (dùng cho cả Tạo mới & Chuyển đổi). */
export async function fetchActiveCinemas() {
  const { default: apiClient } = await getApiModule();
  const data = await apiClient.get('/cinemas');
  return Array.isArray(data) ? data : [];
}

/** Gửi FormData (kèm ảnh đại diện) tới POST /api/v1/admin/employees để tạo nhân viên mới. */
export async function createEmployee(formData) {
  const { default: apiClient } = await getApiModule();
  return apiClient.post('/admin/employees', formData);
}

/** Tra cứu chính xác tài khoản khách hàng theo email, SĐT hoặc username trước khi chuyển đổi. */
export async function lookupCustomerForPromotion(identifier) {
  const { default: apiClient } = await getApiModule();
  return apiClient.post('/admin/employees/customers/lookup', {
    identifier: String(identifier ?? '').trim(),
  });
}

/** Gửi FormData (multipart/form-data) tới POST /api/v1/admin/employees/promotions để nâng cấp khách hàng. */
export async function promoteCustomerToEmployee(formData) {
  const { default: apiClient } = await getApiModule();
  return apiClient.post('/admin/employees/promotions', formData);
}

/** Lấy thông tin chi tiết nhân viên từ GET /api/v1/admin/employees/{id} cho màn hình chỉnh sửa. */
export async function fetchAdminEmployeeForEdit(employeeId) {
  const { default: apiClient } = await getApiModule();
  return apiClient.get(`/admin/employees/${encodeURIComponent(String(employeeId).trim())}`);
}

/** Cập nhật thông tin nhân viên qua PATCH /api/v1/admin/employees/{id} (plain object JSON hoặc FormData). */
export async function updateAdminEmployee(employeeId, payload) {
  const { default: apiClient } = await getApiModule();
  return apiClient.patch(`/admin/employees/${encodeURIComponent(String(employeeId).trim())}`, payload);
}

/** Đặt lại mật khẩu nhân viên qua PATCH /api/v1/admin/employees/{id}/password (không cần mật khẩu cũ). */
export async function resetAdminEmployeePassword(employeeId, { newPassword, confirmPassword }) {
  const { default: apiClient } = await getApiModule();
  return apiClient.patch(
    `/admin/employees/${encodeURIComponent(String(employeeId).trim())}/password`,
    { newPassword, confirmPassword },
  );
}

/** Chuẩn hóa thông báo lỗi trả về từ API nhân viên thành chuỗi tiếng Việt dễ đọc. */
export async function getEmployeeErrorMessage(error) {
  try {
    const { errorMessage } = await getApiModule();
    return errorMessage(error);
  } catch {
    return error?.message || 'Đã có lỗi xảy ra. Vui lòng thử lại.';
  }
}
