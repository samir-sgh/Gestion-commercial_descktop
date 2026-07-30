import apiClient from './client';

const syncApi = {
  getQueue: () => apiClient.invoke('get_sync_queue'),
  enqueue: (payload) => apiClient.invoke('enqueue_sync_event', { data: payload }),
  flush: () => apiClient.invoke('flush_sync_queue'),
  exportBundle: () => apiClient.invoke('export_sync_bundle'),
};

export default syncApi;
