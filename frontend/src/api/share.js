import apiClient from './client';

const shareApi = {
  buildPayload: (payload) => apiClient.invoke('build_share_payload', { data: payload }),
};

export default shareApi;
