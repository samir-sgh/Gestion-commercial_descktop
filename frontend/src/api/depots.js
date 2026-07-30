import apiClient from "./client";

const depotsApi = {
  getAll: (params = {}) =>
    apiClient.invoke("get_depots", { params }),

  getById: (id) =>
    apiClient.invoke("get_depot_by_id", { id }),

  create: (data) =>
    apiClient.invoke("create_depot", { data }),

  update: (id, data) =>
    apiClient.invoke("update_depot", { id, data }),

  delete: (id) =>
    apiClient.invoke("delete_depot", { id }),
};

export default depotsApi;