import { invoke } from "@tauri-apps/api/core";

const devisApi = {
  getAll: (params = {}) =>
    invoke("get_devis", { params }),

  getById: (id) =>
    invoke("get_devis_by_id", { id: Number(id) }),

  create: (data) =>
    invoke("create_devis", { data }),

  updateStatut: (id, statut) =>
    invoke("update_devis_statut", {
      id: Number(id),
      statut,
    }),

  convertir: (id) =>
    invoke("convertir_devis", { id: Number(id) }),

  downloadPdf: (id) =>
    invoke("download_devis_pdf", { id: Number(id) }),
};

export default devisApi;