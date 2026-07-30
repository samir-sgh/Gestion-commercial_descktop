import apiClient from "./client";

const achatsApi = {
  getAll: (params = {}) =>
    apiClient.invoke("get_achats", { params }),

  getById: (id) =>
    apiClient.invoke("get_achat_by_id", { id }),

  create: (data) =>
    apiClient.invoke("create_achat", { data }),

  update: (id, data) =>
    apiClient.invoke("update_achat", { id, data }),

  delete: (id) =>
    apiClient.invoke("delete_achat", { id }),
};

export default achatsApi;