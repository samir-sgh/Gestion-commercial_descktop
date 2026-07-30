import apiClient from './client';

const barcodeApi = {
  generatePayload: (payload) => apiClient.invoke('generate_barcode_payload', { data: payload }),
};

export default barcodeApi;
