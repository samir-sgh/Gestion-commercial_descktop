import { invoke } from '@tauri-apps/api/core';

const parametresApi = {
  getCompanySettings: () => invoke('get_company_settings'),
  saveCompanySettings: (values) => invoke('save_company_settings', { data: { values } }),
  createBackup: () => invoke('create_backup'),
  listBackups: () => invoke('list_backups'),
};

export default parametresApi;
