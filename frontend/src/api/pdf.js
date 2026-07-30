import apiClient from './client';

const pdfApi = {
  getTemplates: () => apiClient.invoke('get_pdf_templates'),
  saveTemplate: (payload) => apiClient.invoke('save_pdf_template', { data: payload }),
};

export default pdfApi;
