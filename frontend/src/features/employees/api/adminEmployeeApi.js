let rootAdminClient;
let apiModulePromise;

function getApiModule() {
  if (!apiModulePromise) apiModulePromise = import('@/services/apiClient');
  return apiModulePromise;
}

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

export async function fetchEmployees({ page = 0, size = 6, keyword = '', tab = 'ALL' } = {}) {
  return (await getRootAdminClient()).get('/api/admin/employees', {
    params: { page, size, keyword: keyword.trim() || undefined, tab },
  });
}

export async function fetchEmployeeDetail(employeeId) {
  return (await getRootAdminClient()).get(`/api/admin/employees/${employeeId}`);
}

export async function resignEmployee(employeeId) {
  return (await getRootAdminClient()).post(`/api/admin/employees/${employeeId}/resign`);
}

export async function disableEmployee(employeeId) {
  return (await getRootAdminClient()).post(`/api/admin/employees/${employeeId}/disable`);
}

export async function getEmployeeErrorMessage(error) {
  try {
    const { errorMessage } = await getApiModule();
    return errorMessage(error);
  } catch {
    return error?.message || 'Đã có lỗi xảy ra. Vui lòng thử lại.';
  }
}
