import apiClient from '@/services/apiClient';
import { getShowingMovies } from '@/features/booking/api/showtimeApi';
import { counterApi } from './counterApi';

export const getStaffPosMovies = () => getShowingMovies();
export const {
  getStaffPosShowtimes, getStaffPosSeatMap, holdCounterSeats, checkoutCounter,
  findCounterCustomer, payCounterCash, createCounterTransfer, getCounterTransfer, confirmCounterTransfer,
} = counterApi(apiClient);
