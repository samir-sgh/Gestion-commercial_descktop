import apiClient from "./client";

export const bonsReceptionApi = {
  getAll: (params = {}) =>
    apiClient.invoke("get_bons_reception", { params }),

  getById: (id) =>
    apiClient.invoke("get_bon_reception_by_id", { id: Number(id) }),

  create: (data) =>
    apiClient.invoke("create_bon_reception", { data }),

  updateStatut: (id, statut) =>
    apiClient.invoke("update_bon_reception_statut", { id: Number(id), statut }),
};

export default bonsReceptionApi;
