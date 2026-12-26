import apiClient from '@/services/apiClient';

export const ticketPriceApi = {
  getAll: (signal) => apiClient.get('/admin/ticket-prices', { signal }),
  getById: (id, signal) => apiClient.get(`/admin/ticket-prices/${encodeURIComponent(id)}`, { signal }),
  update: (id, payload) => apiClient.put(`/admin/ticket-prices/${encodeURIComponent(id)}`, payload),
};

export const getTicketPrices = (config) => apiClient.get('/prices', config);
