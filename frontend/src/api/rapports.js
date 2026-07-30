import apiClient from "./client";

export const rapportsApi = {
  getVentes: (params = {}) =>
    apiClient.invoke("get_rapport_ventes", { params }),

  getAchats: (params = {}) =>
    apiClient.invoke("get_rapport_achats", { params }),
};

export default rapportsApi;