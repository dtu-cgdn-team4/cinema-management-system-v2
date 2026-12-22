import apiClient from '@/services/apiClient';
import { getCinemas } from '@/features/cinemas/api/cinemaApi';

export const fetchActiveCinemas = getCinemas;

export function fetchAdminRooms({ keyword, rapId } = {}) {
  const params = {};
  const trimmed = String(keyword ?? '').trim();
  if (trimmed) params.keyword = trimmed;
  if (rapId) params.rapId = rapId;
  return apiClient.get('/admin/rooms', { params });
}

export function fetchAdminRoomSeats(roomId) {
  return apiClient.get(`/admin/rooms/${roomId}/seats`);
}

export function updateAdminRoomSeats(roomId, seats) {
  return apiClient.put(`/admin/rooms/${roomId}/seats`, { seats });
}

export function createAdminRoom(payload) {
  return apiClient.post('/admin/rooms', payload);
}

export function extractFieldErrors(err) {
  const errors = err?.response?.data?.errors;
  return errors && typeof errors === 'object' ? errors : {};
}
