import apiClient from './client';

export const securityApi = {
  getActionLogs: () => apiClient.invoke('get_action_logs'),
  getAuditHistory: () => apiClient.invoke('get_audit_history'),
  getPasswordStatus: () => apiClient.invoke('get_security_password_status'),
  restoreBackup: (filename) => apiClient.invoke('restore_backup', { data: { filename } }),
};

export default securityApi;
