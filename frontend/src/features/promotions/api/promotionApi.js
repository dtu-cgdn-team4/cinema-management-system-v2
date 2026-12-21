import apiClient from '@/services/apiClient';

// apiClient đã lấy trường data từ ApiResponse của backend. Hai API công khai, không cần đăng nhập.
export const promotionApi = {
  getPromotions: (signal) => apiClient.get('/promotions', { signal, timeout: 8000 }),
  getPromotion: (id, signal) => apiClient.get(`/promotions/${encodeURIComponent(id)}`, { signal, timeout: 8000 }),
};
