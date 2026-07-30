import { invoke } from "@tauri-apps/api/core";

const unwrapData = (response, fallback = []) => {
  if (!response || response.success !== true) {
    return fallback;
  }

  return response.data ?? fallback;
};

export const referentielApi = {
  getCategories: async () => {
    const response = await invoke("get_categories");
    return unwrapData(response);
  },

  getMarques: async () => {
    const response = await invoke("get_marques");
    return unwrapData(response);
  },

  getUnites: async () => {
    const response = await invoke("get_unites");
    return unwrapData(response);
  },

  getDepots: async () => {
    const response = await invoke("get_depots");
    return unwrapData(response);
  },

  getEmplacements: async (params = {}) => {
    const response = await invoke("get_depot_emplacements", {
      params: {
        depot_id: params.depot_id ? Number(params.depot_id) : null,
        search: params.search?.trim() || null,
        actif: typeof params.actif === "boolean" ? params.actif : null,
      },
    });
    return unwrapData(response);
  },

  getFournisseurs: async () => {
    const response = await invoke("get_fournisseurs_actifs");
    return unwrapData(response);
  },

  getAll: async () => {
    const [
      categories,
      marques,
      unites,
      depots,
      fournisseurs,
    ] = await Promise.all([
      referentielApi.getCategories(),
      referentielApi.getMarques(),
      referentielApi.getUnites(),
      referentielApi.getDepots(),
      referentielApi.getFournisseurs(),
    ]);

    return {
      categories,
      marques,
      unites,
      depots,
      fournisseurs,
    };
  },

  createCategorie: async (data) => {
    return invoke("create_categorie", {
      data: {
        nom: data.nom.trim(),
        description: data.description?.trim() || null,
        parent_id: data.parent_id || null,
      },
    });
  },

  createMarque: async (data) => {
    return invoke("create_marque", {
      data: {
        nom: data.nom.trim(),
        logo: data.logo?.trim() || null,
      },
    });
  },

  createDepot: async (data) => {
    return invoke("create_depot", {
      data: {
        nom: data.nom.trim(),
        adresse: data.adresse?.trim() || null,
        telephone: data.telephone?.trim() || null,
        responsable: data.responsable?.trim() || null,
      },
    });
  },

  createEmplacement: async (data) => {
    return invoke("create_depot_emplacement", {
      data: {
        depot_id: Number(data.depot_id),
        parent_id: data.parent_id ? Number(data.parent_id) : null,
        code: data.code.trim(),
        nom: data.nom.trim(),
        type: data.type?.trim() || null,
      },
    });
  },

  updateEmplacement: async (data) => {
    return invoke("update_depot_emplacement", {
      data: {
        id: Number(data.id),
        depot_id: Number(data.depot_id),
        parent_id: data.parent_id ? Number(data.parent_id) : null,
        code: data.code.trim(),
        nom: data.nom.trim(),
        type: data.type?.trim() || null,
        actif: Boolean(data.actif),
      },
    });
  },

  deleteEmplacement: async (id) => {
    return invoke("delete_depot_emplacement", {
      id: Number(id),
    });
  },
};

export default referentielApi;
