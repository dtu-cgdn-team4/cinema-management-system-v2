let adminClientPromise;

async function getAdminClient() {
  if (!adminClientPromise) {
    adminClientPromise = Promise.all([
      import('axios'),
      import('@/services/apiClient'),
    ]).then(([axiosModule, apiModule]) => {
      const baseURL = apiModule.API_BASE_URL.replace(/\/api\/v1\/?$/, '');
      const client = axiosModule.default.create({ baseURL, withCredentials: true });
      client.interceptors.request.use((config) => {
        const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
        if (token) config.headers.Authorization = `Bearer ${token}`;
        return config;
      });
      apiModule.applyRefreshInterceptor(client);
      return client;
    });
  }
  return adminClientPromise;
}

export async function fetchMembers({ page = 0, size = 10, keyword = '', tab = 'ALL' } = {}) {
  const client = await getAdminClient();
  return client.get('/api/admin/members', { params: { page, size, keyword: keyword.trim() || undefined, tab } });
}

export async function fetchMemberDetail(id) {
  return (await getAdminClient()).get(`/api/admin/members/${encodeURIComponent(id)}`);
}

export async function updateMember(id, payload) {
  return (await getAdminClient()).put(`/api/admin/members/${encodeURIComponent(id)}`, payload);
}

export async function lockMember(id) {
  return (await getAdminClient()).patch(`/api/admin/members/${encodeURIComponent(id)}/lock`);
}

export async function unlockMember(id) {
  return (await getAdminClient()).patch(`/api/admin/members/${encodeURIComponent(id)}/unlock`);
}

export async function resetMemberPassword(id) {
  return (await getAdminClient()).post(`/api/admin/members/${encodeURIComponent(id)}/reset-password`);
}

export async function promoteMemberToStaff(id, cinemaId) {
  return (await getAdminClient()).post(`/api/admin/members/${encodeURIComponent(id)}/promote-to-staff`, { cinemaId });
}

export async function getMemberErrorMessage(error) {
  try {
    const { errorMessage } = await import('@/services/apiClient');
    return errorMessage(error);
  } catch {
    return error?.message || 'Đã có lỗi xảy ra. Vui lòng thử lại.';
  }
}
