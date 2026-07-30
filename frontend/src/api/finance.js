import apiClient from './client';

export const financeApi = {
  getDashboard: (params = {}) => apiClient.invoke('get_finance_dashboard', { params }),
};

export default financeApi;
