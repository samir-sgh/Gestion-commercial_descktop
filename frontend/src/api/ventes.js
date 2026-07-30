import apiClient from "./client";

const ventesApi = {
  getAll: (params = {}) =>
    apiClient.invoke("get_ventes", { params }),

  getById: (id) =>
    apiClient.invoke("get_vente_by_id", { id }),

  create: (data) =>
    apiClient.invoke("create_vente", { data }),

  update: (id, data) =>
    apiClient.invoke("update_vente", { id, data }),

  delete: (id) =>
    apiClient.invoke("delete_vente", { id }),
};

export default ventesApi;