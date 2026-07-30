import { invoke } from "@tauri-apps/api/core";

const facturesApi = {
  getAll: (params = {}) =>
    invoke("get_factures", { params }),

  getById: (id) =>
    invoke("get_facture_by_id", { id: Number(id) }),

  create: (data) =>
    invoke("create_facture", { data }),

  updateStatut: (id, statut) =>
    invoke("update_facture_statut", {
      id: Number(id),
      statut,
    }),

  addPaiement: (id, data) =>
    invoke("add_facture_paiement", {
      id: Number(id),
      montant: Number(data.montant),
      mode: data.mode,
      reference: data.reference?.trim() || null,
      date: data.date || null,
      notes: data.notes?.trim() || null,
      caisseSessionId: data.caisse_session_id || null,
    }),

  downloadPdf: (id) =>
    invoke("download_facture_pdf", { id: Number(id) }),
};

export default facturesApi;
