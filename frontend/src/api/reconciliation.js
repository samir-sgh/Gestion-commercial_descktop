import apiClient from './client';

const reconciliationApi = {
  importStatement: (payload) => apiClient.invoke('import_bank_statement', { data: payload }),
  matchStatement: (payload) => apiClient.invoke('match_bank_statement', { data: payload }),
  saveExport: (content) => apiClient.invoke('save_reconciliation_export', { data: { content } }),
};

export default reconciliationApi;
