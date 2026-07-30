import apiClient from "./client";

const tiersApi = {
  getAll: (params = {}) =>
    apiClient.invoke("get_tiers", { params }),

  getById: (id) =>
    apiClient.invoke("get_tier_by_id", { id }),

  create: (data) =>
    apiClient.invoke("create_tier", { data }),

  update: (id, data) =>
    apiClient.invoke("update_tier", { id, data }),

  delete: (id) =>
    apiClient.invoke("delete_tier", { id }),
};

export default tiersApi;