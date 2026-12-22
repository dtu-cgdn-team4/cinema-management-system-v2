import apiClient from '@/services/apiClient';

/**
 * Chuyển payload khuyến mãi sang FormData khi có tệp ảnh upload lên Cloudinary.
 */
function buildPromotionFormData(payload, imageFile) {
  const formData = new FormData();
  if (!payload.autoApplied && payload.code) {
    formData.append('code', payload.code.trim().toUpperCase());
  }
  formData.append('title', payload.title.trim());
  formData.append('content', payload.content.trim());
  if (payload.imageUrl && payload.imageUrl.trim()) {
    formData.append('imageUrl', payload.imageUrl.trim());
  }
  formData.append('discountType', payload.discountType);
  formData.append('discountValue', String(payload.discountValue));
  formData.append('startTime', payload.startTime);
  formData.append('endTime', payload.endTime);
  formData.append('autoApplied', String(Boolean(payload.autoApplied)));
  if (payload.status != null) {
    formData.append('status', String(payload.status));
  }
  if (Array.isArray(payload.daysOfWeek)) {
    payload.daysOfWeek.forEach((day) => formData.append('daysOfWeek', String(day)));
  }
  if (imageFile) {
    formData.append('image', imageFile);
  }
  return formData;
}

function buildPromotionJson(payload) {
  return {
    code: payload.autoApplied ? null : (payload.code || '').trim().toUpperCase(),
    title: payload.title.trim(),
    content: payload.content.trim(),
    imageUrl: (payload.imageUrl || '').trim(),
    discountType: payload.discountType,
    discountValue: Number(payload.discountValue),
    startTime: payload.startTime,
    endTime: payload.endTime,
    autoApplied: Boolean(payload.autoApplied),
    status: payload.status != null ? Number(payload.status) : 1,
    daysOfWeek: Array.isArray(payload.daysOfWeek) ? payload.daysOfWeek : [],
  };
}

/**
 * API quản lý chương trình khuyến mãi & mã giảm giá dành cho Admin (Task 6.15).
 * apiClient đã tự động gắn JWT Bearer token và unwrap trường data trong ApiResponse.
 */
export const adminPromotionApi = {
  getPromotions: ({ keyword = '', status = 'ALL', discountType = 'ALL', autoApplied = null, page = 0, size = 10 } = {}, signal) => {
    const params = { page, size };
    if (keyword.trim()) params.keyword = keyword.trim();
    if (status && status !== 'ALL') params.status = status;
    if (discountType && discountType !== 'ALL') params.discountType = discountType;
    if (autoApplied !== null && autoApplied !== 'ALL') params.autoApplied = autoApplied;
    return apiClient.get('/admin/promotions', { params, signal, timeout: 10000 });
  },

  getPromotionDetail: (id, signal) =>
    apiClient.get(`/admin/promotions/${encodeURIComponent(id)}`, { signal, timeout: 10000 }),

  createPromotion: (payload, imageFile) => {
    if (imageFile) {
      return apiClient.post('/admin/promotions', buildPromotionFormData(payload, imageFile), {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 20000,
      });
    }
    return apiClient.post('/admin/promotions', buildPromotionJson(payload), { timeout: 10000 });
  },

  updatePromotion: (id, payload, imageFile) => {
    const path = `/admin/promotions/${encodeURIComponent(id)}`;
    if (imageFile) {
      return apiClient.put(path, buildPromotionFormData(payload, imageFile), {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 20000,
      });
    }
    return apiClient.put(path, buildPromotionJson(payload), { timeout: 10000 });
  },

  deactivatePromotion: (id) =>
    apiClient.delete(`/admin/promotions/${encodeURIComponent(id)}`, { timeout: 10000 }),

  restorePromotion: (id) =>
    apiClient.patch(`/admin/promotions/${encodeURIComponent(id)}/restore`, null, { timeout: 10000 }),
};
