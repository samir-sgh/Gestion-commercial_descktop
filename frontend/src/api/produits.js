import { invoke } from "@tauri-apps/api/core";

const normalizeId = (id) => {
  const parsedId = Number(id);

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new Error("Identifiant produit invalide");
  }

  return parsedId;
};

const normalizeFilters = (params = {}) => ({
  search: params.search?.trim() || null,

  categorie_id:
    params.categorie_id !== undefined &&
      params.categorie_id !== null &&
      params.categorie_id !== ""
      ? Number(params.categorie_id)
      : null,

  marque_id:
    params.marque_id !== undefined &&
      params.marque_id !== null &&
      params.marque_id !== ""
      ? Number(params.marque_id)
      : null,

  unite_id:
    params.unite_id !== undefined &&
      params.unite_id !== null &&
      params.unite_id !== ""
      ? Number(params.unite_id)
      : null,

  depot_id:
    params.depot_id !== undefined &&
      params.depot_id !== null &&
      params.depot_id !== ""
      ? Number(params.depot_id)
      : null,

  actif:
    typeof params.actif === "boolean"
      ? params.actif
      : null,

  en_promotion:
    typeof params.en_promotion === "boolean"
      ? params.en_promotion
      : null,

  stock_faible:
    typeof params.stock_faible === "boolean"
      ? params.stock_faible
      : null,

  rupture_stock:
    typeof params.rupture_stock === "boolean"
      ? params.rupture_stock
      : null,

  prix_min:
    params.prix_min !== undefined &&
      params.prix_min !== null &&
      params.prix_min !== ""
      ? Number(params.prix_min)
      : null,

  prix_max:
    params.prix_max !== undefined &&
      params.prix_max !== null &&
      params.prix_max !== ""
      ? Number(params.prix_max)
      : null,

  page: Math.max(Number(params.page) || 1, 1),
  page_size: Math.max(Number(params.page_size) || 20, 1),
});

const normalizeOptionalText = (value) => {
  if (typeof value !== "string") {
    return value ?? null;
  }

  const trimmedValue = value.trim();

  return trimmedValue || null;
};

const normalizeProduitPayload = (produit = {}) => ({
  nom: produit.nom?.trim() || "",
  reference: produit.reference?.trim() || "",
  description: normalizeOptionalText(produit.description),

  categorie_id:
    produit.categorie_id !== undefined &&
      produit.categorie_id !== null &&
      produit.categorie_id !== ""
      ? Number(produit.categorie_id)
      : null,

  marque_id:
    produit.marque_id !== undefined &&
      produit.marque_id !== null &&
      produit.marque_id !== ""
      ? Number(produit.marque_id)
      : null,

  unite_id:
    produit.unite_id !== undefined &&
      produit.unite_id !== null &&
      produit.unite_id !== ""
      ? Number(produit.unite_id)
      : null,

  depot_id:
    produit.depot_id !== undefined &&
      produit.depot_id !== null &&
      produit.depot_id !== ""
      ? Number(produit.depot_id)
      : null,

  tva: Number(produit.tva) || 0,
  prix_achat: Number(produit.prix_achat) || 0,
  prix_vente: Number(produit.prix_vente) || 0,
  prix_gros: Number(produit.prix_gros) || 0,

  quantite: Number(produit.quantite) || 0,
  seuil_min: Number(produit.seuil_min) || 0,

  code_barre: normalizeOptionalText(produit.code_barre),

  images: Array.isArray(produit.images)
    ? produit.images
      .filter((image) => image?.image_path)
      .map((image, index) => ({
        image_path: image.image_path,
        ordre: Number(image.ordre) || index + 1,
        is_principal: Boolean(image.is_principal),
      }))
    : [],

  fournisseurs: Array.isArray(produit.fournisseurs)
    ? produit.fournisseurs
      .filter((item) => item?.fournisseur_id)
      .map((item) => ({
        fournisseur_id: Number(item.fournisseur_id),
        reference_fournisseur: normalizeOptionalText(
          item.reference_fournisseur
        ),
        prix_achat:
          item.prix_achat !== undefined &&
            item.prix_achat !== null &&
            item.prix_achat !== ""
            ? Number(item.prix_achat)
            : null,
        delai_livraison:
          item.delai_livraison !== undefined &&
            item.delai_livraison !== null &&
            item.delai_livraison !== ""
            ? Number(item.delai_livraison)
            : null,
        is_default: Boolean(item.is_default),
      }))
    : [],

  promotion: produit.promotion
    ? {
      nom: produit.promotion.nom?.trim() || "",
      prix:
        produit.promotion.prix !== undefined &&
          produit.promotion.prix !== null &&
          produit.promotion.prix !== ""
          ? Number(produit.promotion.prix)
          : null,
      pourcentage:
        produit.promotion.pourcentage !== undefined &&
          produit.promotion.pourcentage !== null &&
          produit.promotion.pourcentage !== ""
          ? Number(produit.promotion.pourcentage)
          : null,
      date_debut: normalizeOptionalText(
        produit.promotion.date_debut
      ),
      date_fin: normalizeOptionalText(
        produit.promotion.date_fin
      ),
      active:
        produit.promotion.active !== undefined
          ? Boolean(produit.promotion.active)
          : true,
    }
    : null,
});

const normalizeUpdatePayload = (id, produit = {}) => ({
  id: normalizeId(id),

  nom: produit.nom?.trim() || "",
  reference: produit.reference?.trim() || "",
  description: normalizeOptionalText(produit.description),

  categorie_id:
    produit.categorie_id !== undefined &&
      produit.categorie_id !== null &&
      produit.categorie_id !== ""
      ? Number(produit.categorie_id)
      : null,

  marque_id:
    produit.marque_id !== undefined &&
      produit.marque_id !== null &&
      produit.marque_id !== ""
      ? Number(produit.marque_id)
      : null,

  unite_id:
    produit.unite_id !== undefined &&
      produit.unite_id !== null &&
      produit.unite_id !== ""
      ? Number(produit.unite_id)
      : null,

  depot_id:
    produit.depot_id !== undefined &&
      produit.depot_id !== null &&
      produit.depot_id !== ""
      ? Number(produit.depot_id)
      : null,

  tva: Number(produit.tva) || 0,
  prix_achat: Number(produit.prix_achat) || 0,
  prix_vente: Number(produit.prix_vente) || 0,
  prix_gros: Number(produit.prix_gros) || 0,

  quantite: Number(produit.quantite) || 0,
  seuil_min: Number(produit.seuil_min) || 0,

  code_barre: normalizeOptionalText(produit.code_barre),

  images: Array.isArray(produit.images)
    ? produit.images
      .filter((image) => image?.image_path)
      .map((image, index) => ({
        image_path: image.image_path,
        ordre: Number(image.ordre) || index + 1,
        is_principal: Boolean(image.is_principal),
      }))
    : [],

  fournisseurs: Array.isArray(produit.fournisseurs)
    ? produit.fournisseurs
      .filter((item) => item?.fournisseur_id)
      .map((item) => ({
        fournisseur_id: Number(item.fournisseur_id),
        reference_fournisseur: normalizeOptionalText(
          item.reference_fournisseur
        ),
        prix_achat:
          item.prix_achat !== undefined &&
            item.prix_achat !== null &&
            item.prix_achat !== ""
            ? Number(item.prix_achat)
            : null,
        delai_livraison:
          item.delai_livraison !== undefined &&
            item.delai_livraison !== null &&
            item.delai_livraison !== ""
            ? Number(item.delai_livraison)
            : null,
        is_default: Boolean(item.is_default),
      }))
    : [],
});

export const produitsApi = {
  getAll: async (params = {}) => {
    return invoke("get_produits", {
      params: normalizeFilters(params),
    });
  },

  getById: async (id) => {
    return invoke("get_produit", {
      id: normalizeId(id),
    });
  },

  getPriceHistory: async (id) => {
    return invoke("get_produit_price_history", {
      id: normalizeId(id),
    });
  },

  create: async (produit) => {
    return invoke("create_produit", {
      produit: normalizeProduitPayload(produit),
    });
  },

  update: async (id, produit) => {
    const productId = normalizeId(id);

    return invoke("update_produit", {
      id: productId,
      produit: normalizeUpdatePayload(productId, produit),
    });
  },

  toggleActive: async (id) => {
    return invoke("delete_produit", {
      id: normalizeId(id),
    });
  },

  delete: async (id) => {
    return invoke("delete_produit", {
      id: normalizeId(id),
    });
  },

  remove: async (id) => {
    return invoke("remove_produit", {
      id: normalizeId(id),
    });
  },

  copyImage: async (sourcePath, reference) => {
    if (!sourcePath?.trim()) {
      throw new Error("Le chemin de l'image est obligatoire");
    }

    if (!reference?.trim()) {
      throw new Error(
        "La référence du produit est obligatoire avant d'importer l'image"
      );
    }

    return invoke("copy_product_image", {
      sourcePath: sourcePath.trim(),
      reference: reference.trim(),
    });
  },

  updatePromotion: async (
    produitId,
    promotion
  ) => {
    return invoke(
      "update_produit_promotion",
      {
        produitId: normalizeId(produitId),
        promotion,
      }
    );
  },

  addImage: async (
    produitId,
    imagePath,
    isPrincipal = true
  ) => {
    return invoke("add_produit_image", {
      produitId: normalizeId(produitId),
      imagePath,
      isPrincipal,
    });
  },
};

const normalizeOptionalNumber = (value) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number
    : null;
};

export const stockApi = {
  getOverview: async (params = {}) => {
    return invoke("get_stock_overview", {
      params: {
        search: params.search?.trim() || null,

        depot_id: normalizeOptionalNumber(
          params.depot_id
        ),

        alerte:
          typeof params.alerte === "boolean"
            ? params.alerte
            : null,

        rupture:
          typeof params.rupture === "boolean"
            ? params.rupture
            : null,

        actif:
          typeof params.actif === "boolean"
            ? params.actif
            : null,
      },
    });
  },

  getAlertes: async () => {
    return invoke("get_stock_alertes");
  },

  createMouvement: async (mouvement) => {
    return invoke("create_stock_mouvement", {
      mouvement: {
        produit_id: normalizeId(
          mouvement.produit_id
        ),

        depot_id:
          mouvement.depot_id !== undefined &&
            mouvement.depot_id !== null &&
            mouvement.depot_id !== ""
            ? normalizeId(mouvement.depot_id)
            : null,

        lot_id:
          mouvement.lot_id !== undefined &&
            mouvement.lot_id !== null &&
            mouvement.lot_id !== ""
            ? normalizeId(mouvement.lot_id)
            : null,

        type: String(
          mouvement.type || ""
        )
          .trim()
          .toUpperCase(),

        quantite: Number(
          mouvement.quantite || 0
        ),

        reference_document:
          normalizeOptionalText(
            mouvement.reference_document
          ),
      },
    });
  },

  createTransfer: async (transfer) => {
    return invoke("create_stock_transfer", {
      transfer: {
        produit_id: normalizeId(transfer.produit_id),
        depot_source_id: normalizeId(transfer.depot_source_id),
        depot_destination_id: normalizeId(transfer.depot_destination_id),
        lot_id: normalizeOptionalNumber(transfer.lot_id),
        emplacement_source_id: normalizeOptionalNumber(transfer.emplacement_source_id),
        emplacement_destination_id: normalizeOptionalNumber(transfer.emplacement_destination_id),
        quantite: Number(transfer.quantite || 0),
        reference_document: normalizeOptionalText(transfer.reference_document),
      },
    });
  },

  assignEmplacement: async (data) => {
    return invoke("assign_stock_emplacement", {
      data: {
        produit_id: normalizeId(data.produit_id),
        depot_id: normalizeId(data.depot_id),
        emplacement_id:
          data.emplacement_id !== undefined &&
            data.emplacement_id !== null &&
            data.emplacement_id !== ""
            ? normalizeId(data.emplacement_id)
            : null,
      },
    });
  },

  getMouvements: async (
    produitId,
    params = {}
  ) => {
    return invoke("get_produit_mouvements", {
      id: normalizeId(produitId),

      params: {
        type:
          params.type?.trim().toUpperCase() ||
          null,

        depot_id: normalizeOptionalNumber(
          params.depot_id
        ),

        date_debut:
          normalizeOptionalText(
            params.date_debut
          ),

        date_fin:
          normalizeOptionalText(
            params.date_fin
          ),

        limit:
          normalizeOptionalNumber(
            params.limit
          ),
      },
    });
  },

  getAllMouvements: async (params = {}) => {
    return invoke("get_stock_mouvements", {
      params: {
        produit_id: normalizeOptionalNumber(params.produit_id),
        type: params.type?.trim().toUpperCase() || null,
        depot_id: normalizeOptionalNumber(params.depot_id),
        emplacement_id: normalizeOptionalNumber(params.emplacement_id),
        date_debut: normalizeOptionalText(params.date_debut),
        date_fin: normalizeOptionalText(params.date_fin),
        limit: normalizeOptionalNumber(params.limit),
      },
    });
  },
};

export const stockLotsApi = {
  getLots: async (params = {}) => {
    return invoke("get_stock_lots", {
      params: {
        produit_id: normalizeOptionalNumber(params.produit_id),
        depot_id: normalizeOptionalNumber(params.depot_id),
        emplacement_id: normalizeOptionalNumber(params.emplacement_id),
        search: normalizeOptionalText(params.search),
        statut: normalizeOptionalText(params.statut),
        expiration_avant: normalizeOptionalText(params.expiration_avant),
      },
    });
  },

  createLot: async (data) => {
    return invoke("create_stock_lot", {
      data: {
        produit_id: normalizeId(data.produit_id),
        depot_id: normalizeId(data.depot_id),
        emplacement_id: normalizeOptionalNumber(data.emplacement_id),
        numero_lot: normalizeOptionalText(data.numero_lot),
        numero_serie: normalizeOptionalText(data.numero_serie),
        quantite: Number(data.quantite || 0),
        date_expiration: normalizeOptionalText(data.date_expiration),
        statut: normalizeOptionalText(data.statut),
        notes: normalizeOptionalText(data.notes),
      },
    });
  },

  updateLot: async (data) => {
    return invoke("update_stock_lot", {
      data: {
        id: normalizeId(data.id),
        produit_id: normalizeId(data.produit_id),
        depot_id: normalizeId(data.depot_id),
        emplacement_id: normalizeOptionalNumber(data.emplacement_id),
        numero_lot: normalizeOptionalText(data.numero_lot),
        numero_serie: normalizeOptionalText(data.numero_serie),
        quantite: Number(data.quantite || 0),
        date_expiration: normalizeOptionalText(data.date_expiration),
        statut: normalizeOptionalText(data.statut),
        notes: normalizeOptionalText(data.notes),
      },
    });
  },

  deleteLot: async (id) => {
    return invoke("delete_stock_lot", {
      id: normalizeId(id),
    });
  },
};

export const inventaireApi = {
  getSessions: async () => {
    return invoke("get_inventaire_sessions");
  },

  createSession: async (session) => {
    return invoke("create_inventaire_session", {
      session: {
        depot_id: normalizeId(session.depot_id),
        user_id: normalizeOptionalNumber(session.user_id),
        notes: normalizeOptionalText(session.notes),
      },
    });
  },

  updateSession: async (session) => {
    return invoke("update_inventaire_session", {
      session: {
        id: normalizeId(session.id),
        depot_id: normalizeId(session.depot_id),
        notes: normalizeOptionalText(session.notes),
      },
    });
  },

  getDetail: async (id) => {
    return invoke("get_inventaire_detail", {
      id: normalizeId(id),
    });
  },

  upsertLigne: async (ligne) => {
    return invoke("upsert_inventaire_ligne", {
      ligne: {
        session_id: normalizeId(ligne.session_id),
        produit_id: normalizeId(ligne.produit_id),
        quantite_comptee: Number(ligne.quantite_comptee || 0),
      },
    });
  },

  validateSession: async (id) => {
    return invoke("validate_inventaire_session", {
      id: normalizeId(id),
    });
  },
};

export default produitsApi;
