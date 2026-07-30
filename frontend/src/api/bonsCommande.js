import apiClient from "./client";

export const bonsCommandeApi = {
  getAll: (params = {}) =>
    apiClient.invoke("get_bons_commande", { params }),

  getById: (id) =>
    apiClient.invoke("get_bon_commande_by_id", { id: Number(id) }),

  create: (data) =>
    apiClient.invoke("create_bon_commande", { data }),

  updateStatut: (id, statut) =>
    apiClient.invoke("update_bon_commande_statut", { id: Number(id), statut }),

  downloadPdf: (id) =>
    apiClient.invoke("download_bon_commande_pdf", { id: Number(id) }),
};

export default bonsCommandeApi;
