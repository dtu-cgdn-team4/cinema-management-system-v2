import { getCinemas } from '@/features/cinemas/api/cinemaApi';
import { getSeatMap } from '@/features/booking/api/seatApi';
import { getShowingMovies, getShowtimes } from '@/features/booking/api/showtimeApi';
import { isStaffMockEnabled } from './staffMockMode';
import { mockCreateCounterBooking, mockGetCinemas, mockGetMovies, mockGetSeatMap, mockGetShowtimes } from './staffMockData';

export const getStaffPosCinemas = () => (isStaffMockEnabled() ? mockGetCinemas() : getCinemas());
export const getStaffPosMovies = () => (isStaffMockEnabled() ? mockGetMovies() : getShowingMovies());
export const getStaffPosShowtimes = (movieId, options) =>
  (isStaffMockEnabled() ? mockGetShowtimes(movieId, options) : getShowtimes(movieId, options));
export const getStaffPosSeatMap = (showtimeId) =>
  (isStaffMockEnabled() ? mockGetSeatMap(showtimeId) : getSeatMap(showtimeId));

/** Counter sale endpoint is not available in the current backend; mock mode completes the POS flow. */
export const createStaffCounterBooking = (payload) => {
  if (isStaffMockEnabled()) return mockCreateCounterBooking(payload);
  return Promise.reject(new Error('Backend chưa có API bán vé tại quầy. Bật VITE_USE_STAFF_MOCK_API=true để tiếp tục demo.'));
};
