import { invoke } from "@tauri-apps/api/core";

export const fournisseursApi = {
  getAll: (params = {}) => invoke("get_fournisseurs", { params }),
  getById: (id) => invoke("get_fournisseur_by_id", { id: Number(id) }),
  getProductPrices: (id) => invoke("get_fournisseur_product_prices", { id: Number(id) }),
  getPurchaseHistory: (id) => invoke("get_fournisseur_purchase_history", { id: Number(id) }),
  create: (data) => invoke("create_fournisseur", { data }),
  update: (id, data) =>
    invoke("update_fournisseur", {
      id: Number(id),
      data: { ...data, id: Number(id) },
    }),
  delete: (id) => invoke("delete_fournisseur", { id: Number(id) }),
};

export default fournisseursApi;
