import { invoke } from '@tauri-apps/api/core';

const caisseApi = {
  getCurrentSession: () => invoke('get_current_caisse_session'),
  openSession: (data) => invoke('open_caisse_session', { data }),
  closeSession: (data) => invoke('close_caisse_session', { data }),
  getSessions: () => invoke('get_caisse_sessions'),
};

export default caisseApi;
