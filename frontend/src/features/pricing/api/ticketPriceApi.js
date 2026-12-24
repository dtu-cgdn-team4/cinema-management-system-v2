import apiClient from '../../../services/apiClient';

/** Weekly public ticket prices used by the customer price page. */
export const getTicketPrices = (config) => apiClient.get('/prices', config);
