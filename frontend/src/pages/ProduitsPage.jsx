import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Link,
  useSearchParams,
} from "react-router-dom";
import {
  Plus,
  Search,
  Filter,
  Package,
  Eye,
  Edit,
  Trash2,
  Pause,
  Play,
  X,
  ShieldAlert,
  Barcode,
  Printer,
  ChevronLeft,
  ChevronRight,
  Tag,
} from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
import toast from "react-hot-toast";
import referentielApi from "../api/referentiel";

import { produitsApi } from "../api/produits";
import StatusBadge from "../components/shared/StatusBadge";
import ConfirmDialog from "../components/shared/ConfirmDialog";
import LoadingSpinner from "../components/shared/LoadingSpinner";
import { cn } from "../lib/utils";

const DEFAULT_PAGE_SIZE = 20;

const getBooleanFilter = (value) => {
  if (value === "true") return true;
  if (value === "false") return false;

  return null;
};

const getErrorMessage = (error, fallback) => {
  if (typeof error === "string") {
    return error;
  }

  return (
    error?.message ||
    error?.response?.data?.message ||
    fallback
  );
};

const getProduitImagePath = (produit) => {
  const path =
    produit?.image_principale ||
    produit?.image_path ||
    produit?.images?.find(
      (image) => image.is_principal
    )?.image_path ||
    produit?.images?.[0]?.image_path ||
    "";

  return typeof path === "string"
    ? path.trim()
    : "";
};

function ProduitImage({
  produit,
  className = "",
}) {
  const [hasError, setHasError] =
    useState(false);

  const imagePath =
    getProduitImagePath(produit);

  useEffect(() => {
    setHasError(false);
  }, [imagePath]);

  if (!imagePath || hasError) {
    return (
      <Package
        size={18}
        className="text-gray-400"
      />
    );
  }

  return (
    <img
      src={convertFileSrc(imagePath)}
      alt={produit?.nom || "Produit"}
      className={className}
      onError={() => {
        console.error(
          "Impossible d'afficher l'image du produit :",
          {
            produitId: produit?.id,
            imagePath,
            convertedPath:
              convertFileSrc(imagePath),
          }
        );

        setHasError(true);
      }}
    />
  );
}

export default function ProduitsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [marques, setMarques] = useState([]);
  const [loadingReferentiel, setLoadingReferentiel] = useState(true);

  const [produits, setProduits] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
    totalPages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const [search, setSearch] = useState(
    searchParams.get("search") || ""
  );

  const [filters, setFilters] = useState({
    categorie_id:
      searchParams.get("categorie_id") || "",
    marque_id:
      searchParams.get("marque_id") || "",
    actif:
      searchParams.get("actif") || "",
    en_promotion:
      searchParams.get("en_promotion") || "",
    stock_faible:
      searchParams.get("stock_faible") === "true",
    rupture_stock:
      searchParams.get("rupture_stock") === "true",
  });

  const [showFilters, setShowFilters] = useState(false);

  const [toggleDialog, setToggleDialog] = useState({
    open: false,
    produit: null,
  });

  const [removeDialog, setRemoveDialog] = useState({
    open: false,
    produit: null,
  });

  const [deactivateFallbackDialog, setDeactivateFallbackDialog] = useState({
    open: false,
    produit: null,
    reason: "",
  });

  const currentPage = Math.max(
    Number(searchParams.get("page")) || 1,
    1
  );

  const currentPageSize = Math.max(
    Number(searchParams.get("page_size")) ||
    DEFAULT_PAGE_SIZE,
    1
  );

  const fetchReferentiel = useCallback(async () => {
    setLoadingReferentiel(true);

    try {
      const data = await referentielApi.getAll();

      setCategories(
        Array.isArray(data.categories)
          ? data.categories
          : []
      );

      setMarques(
        Array.isArray(data.marques)
          ? data.marques
          : []
      );
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          "Erreur lors du chargement des catégories et marques"
        )
      );

      setCategories([]);
      setMarques([]);
    } finally {
      setLoadingReferentiel(false);
    }
  }, []);

  const fetchProduits = useCallback(async () => {
    setLoading(true);

    try {
      const response = await produitsApi.getAll({
        search:
          searchParams.get("search") || null,

        categorie_id:
          searchParams.get("categorie_id") || null,

        marque_id:
          searchParams.get("marque_id") || null,

        actif: getBooleanFilter(
          searchParams.get("actif")
        ),

        en_promotion: getBooleanFilter(
          searchParams.get("en_promotion")
        ),

        stock_faible:
          searchParams.get("stock_faible") === "true"
            ? true
            : null,

        rupture_stock:
          searchParams.get("rupture_stock") === "true"
            ? true
            : null,

        page: currentPage,
        page_size: currentPageSize,
      });

      const pageData = response?.data || {};

      console.log(
        "Produits reçus depuis Rust :",
        pageData.data
      );

      const total = Number(pageData.total || 0);
      const page = Number(pageData.page || currentPage);
      const pageSize = Number(
        pageData.page_size || currentPageSize
      );

      const totalPages = Math.max(
        Math.ceil(total / pageSize),
        1
      );

      setProduits(
        Array.isArray(pageData.data)
          ? pageData.data
          : []
      );

      setPagination({
        total,
        page,
        pageSize,
        totalPages,
      });
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          "Erreur lors du chargement des produits"
        )
      );

      setProduits([]);
      setPagination({
        total: 0,
        page: 1,
        pageSize: currentPageSize,
        totalPages: 1,
      });
    } finally {
      setLoading(false);
    }
  }, [
    searchParams,
    currentPage,
    currentPageSize,
  ]);

  useEffect(() => {
    fetchReferentiel();
  }, [fetchReferentiel]);

  useEffect(() => {
    fetchProduits();
  }, [fetchProduits]);

  useEffect(() => {
    setSearch(searchParams.get("search") || "");

    setFilters({
      categorie_id:
        searchParams.get("categorie_id") || "",
      marque_id:
        searchParams.get("marque_id") || "",
      actif:
        searchParams.get("actif") || "",
      en_promotion:
        searchParams.get("en_promotion") || "",
      stock_faible:
        searchParams.get("stock_faible") === "true",
      rupture_stock:
        searchParams.get("rupture_stock") === "true",
    });
  }, [searchParams]);

  // const categories = useMemo(() => {
  //   const map = new Map();

  //   produits.forEach((produit) => {
  //     if (
  //       produit.categorie_id &&
  //       produit.categorie_nom
  //     ) {
  //       map.set(
  //         produit.categorie_id,
  //         produit.categorie_nom
  //       );
  //     }
  //   });

  //   return Array.from(map, ([id, nom]) => ({
  //     id,
  //     nom,
  //   })).sort((a, b) =>
  //     a.nom.localeCompare(b.nom, "fr")
  //   );
  // }, [produits]);

  // const marques = useMemo(() => {
  //   const map = new Map();

  //   produits.forEach((produit) => {
  //     if (
  //       produit.marque_id &&
  //       produit.marque_nom
  //     ) {
  //       map.set(
  //         produit.marque_id,
  //         produit.marque_nom
  //       );
  //     }
  //   });

  //   return Array.from(map, ([id, nom]) => ({
  //     id,
  //     nom,
  //   })).sort((a, b) =>
  //     a.nom.localeCompare(b.nom, "fr")
  //   );
  // }, [produits]);

  const pageStatistics = useMemo(() => {
    return {
      actifs: produits.filter(
        (produit) => produit.actif
      ).length,

      stockFaible: produits.filter((produit) => {
        const quantite = Number(
          produit.quantite || 0
        );

        const seuil = Number(
          produit.seuil_min || 0
        );

        return (
          quantite > 0 &&
          seuil > 0 &&
          quantite <= seuil
        );
      }).length,

      rupture: produits.filter(
        (produit) =>
          Number(produit.quantite || 0) <= 0
      ).length,

      promotions: produits.filter(
        (produit) => produit.en_promotion
      ).length,
    };
  }, [produits]);

  const updateSearchParams = ({
    page = 1,
    values = {},
  } = {}) => {
    const params = new URLSearchParams();

    const nextValues = {
      search,
      ...filters,
      ...values,
    };

    if (nextValues.search?.trim()) {
      params.set(
        "search",
        nextValues.search.trim()
      );
    }

    if (nextValues.categorie_id) {
      params.set(
        "categorie_id",
        nextValues.categorie_id
      );
    }

    if (nextValues.marque_id) {
      params.set(
        "marque_id",
        nextValues.marque_id
      );
    }

    if (nextValues.actif !== "") {
      params.set("actif", nextValues.actif);
    }

    if (nextValues.en_promotion !== "") {
      params.set(
        "en_promotion",
        nextValues.en_promotion
      );
    }

    if (nextValues.stock_faible) {
      params.set("stock_faible", "true");
    }

    if (nextValues.rupture_stock) {
      params.set("rupture_stock", "true");
    }

    params.set("page", String(page));
    params.set(
      "page_size",
      String(currentPageSize)
    );

    setSearchParams(params);
  };

  const handleSearch = (event) => {
    event.preventDefault();

    updateSearchParams({
      page: 1,
    });
  };

  const handleFilterChange = (name, value) => {
    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const applyFilters = () => {
    updateSearchParams({
      page: 1,
    });
  };

  const resetFilters = () => {
    setSearch("");

    setFilters({
      categorie_id: "",
      marque_id: "",
      actif: "",
      en_promotion: "",
      stock_faible: false,
      rupture_stock: false,
    });

    setSearchParams({
      page: "1",
      page_size: String(DEFAULT_PAGE_SIZE),
    });
  };

  const goToPage = (page) => {
    if (
      page < 1 ||
      page > pagination.totalPages ||
      page === pagination.page
    ) {
      return;
    }

    const params = new URLSearchParams(
      searchParams
    );

    params.set("page", String(page));

    setSearchParams(params);
  };

  const changePageSize = (pageSize) => {
    const params = new URLSearchParams(
      searchParams
    );

    params.set("page", "1");
    params.set(
      "page_size",
      String(pageSize)
    );

    setSearchParams(params);
  };

  const handleToggleActif = async () => {
    const produit = toggleDialog.produit;

    if (!produit || actionLoading) {
      return;
    }

    setActionLoading(true);

    try {
      await produitsApi.toggleActive(produit.id);

      toast.success(
        produit.actif
          ? "Produit désactivé avec succès"
          : "Produit activé avec succès"
      );

      setToggleDialog({
        open: false,
        produit: null,
      });



      await fetchProduits();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          "Erreur lors du changement de statut"
        )
      );
    } finally {
      setActionLoading(false);
    }
  };

  const isProtectedDeletionError = (error) => {
    const message = getErrorMessage(error, "").toLowerCase();

    return (
      message.includes("historique") ||
      message.includes("stock") ||
      message.includes("facture") ||
      message.includes("devis") ||
      message.includes("utilisé") ||
      message.includes("impossible de supprimer définitivement")
    );
  };

  const handleRemove = async () => {
    const produit = removeDialog.produit;

    if (!produit || actionLoading) {
      return;
    }

    setActionLoading(true);

    try {
      await produitsApi.remove(produit.id);

      toast.success("Produit supprimé définitivement");

      setRemoveDialog({
        open: false,
        produit: null,
      });

      if (
        produits.length === 1 &&
        pagination.page > 1
      ) {
        goToPage(pagination.page - 1);
      } else {
        await fetchProduits();
      }
    } catch (error) {
      const message = getErrorMessage(
        error,
        "Erreur lors de la suppression définitive"
      );

      if (isProtectedDeletionError(error)) {
        setRemoveDialog({
          open: false,
          produit: null,
        });

        setDeactivateFallbackDialog({
          open: true,
          produit,
          reason: message,
        });
      } else {
        toast.error(message);
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleFallbackDeactivate = async () => {
    const produit = deactivateFallbackDialog.produit;

    if (!produit || actionLoading) {
      return;
    }

    if (!produit.actif) {
      toast.error("Ce produit est déjà désactivé");

      setDeactivateFallbackDialog({
        open: false,
        produit: null,
        reason: "",
      });

      return;
    }

    setActionLoading(true);

    try {
      await produitsApi.toggleActive(produit.id);

      toast.success("Produit désactivé avec succès");

      setDeactivateFallbackDialog({
        open: false,
        produit: null,
        reason: "",
      });

      await fetchProduits();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          "Erreur lors de la désactivation du produit"
        )
      );
    } finally {
      setActionLoading(false);
    }
  };

  const formatPrice = (value) =>
    Number(value || 0).toLocaleString(
      "fr-FR",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    );

  const getPrixTtc = (produit) => {
    const prixHt = Number(
      produit.prix_vente || 0
    );

    const tva = Number(produit.tva || 0);

    return prixHt + prixHt * (tva / 100);
  };

  const getDisplayedPrice = (produit) => {
    if (
      produit.en_promotion &&
      produit.prix_promotionnel !== null &&
      produit.prix_promotionnel !== undefined
    ) {
      return Number(
        produit.prix_promotionnel
      );
    }

    return Number(produit.prix_vente || 0);
  };

  const getStockBadge = (produit) => {
    const quantite = Number(
      produit.quantite || 0
    );

    const seuil = Number(
      produit.seuil_min || 0
    );

    if (quantite <= 0) {
      return {
        label: "Rupture",
        className:
          "bg-danger-50 text-danger-700",
        alert: true,
      };
    }

    if (
      seuil > 0 &&
      quantite <= seuil
    ) {
      return {
        label: "Stock faible",
        className:
          "bg-warning-50 text-warning-700",
        alert: true,
      };
    }

    return {
      label: "Disponible",
      className:
        "bg-success-50 text-success-700",
      alert: false,
    };
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Produits
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            {pagination.total} produit
            {pagination.total > 1 ? "s" : ""} trouvé
            {pagination.total > 1 ? "s" : ""}
          </p>
        </div>

        <Link
          to="/produits/new"
          className="btn-primary"
        >
          <Plus size={16} />
          Nouveau produit
        </Link>
      </div>

      {/* Indicateurs de la page actuelle */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-4">
          <p className="text-sm text-gray-500">
            Affichés sur cette page
          </p>

          <p className="mt-1 text-2xl font-bold text-gray-900">
            {produits.length}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-sm text-gray-500">
            Produits actifs
          </p>

          <p className="mt-1 text-2xl font-bold text-success-600">
            {pageStatistics.actifs}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-sm text-gray-500">
            Stock faible
          </p>

          <p className="mt-1 text-2xl font-bold text-warning-600">
            {pageStatistics.stockFaible}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-sm text-gray-500">
            Rupture de stock
          </p>

          <p className="mt-1 text-2xl font-bold text-danger-600">
            {pageStatistics.rupture}
          </p>
        </div>
      </div>

      {/* Recherche et filtres */}
      <div className="card p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <form
            onSubmit={handleSearch}
            className="relative flex-1"
          >
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Nom, référence, catégorie, marque ou code-barres..."
              className="input pl-11"
            />
          </form>

          <button
            type="button"
            onClick={() =>
              setShowFilters(
                (previous) => !previous
              )
            }
            className={cn(
              "btn-secondary",
              showFilters &&
              "border-accent-300 bg-accent-50"
            )}
          >
            <Filter size={16} />
            Filtres
          </button>
        </div>

        {showFilters && (
          <div className="mt-4 border-t border-gray-100 pt-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              <select
                value={filters.categorie_id}
                onChange={(event) =>
                  handleFilterChange(
                    "categorie_id",
                    event.target.value
                  )
                }
                disabled={loadingReferentiel}
                className="input py-2 text-sm disabled:cursor-not-allowed disabled:bg-gray-100"
              >
                <option value="">
                  {loadingReferentiel
                    ? "Chargement des catégories..."
                    : "Toutes les catégories"}
                </option>

                {categories.map((categorie) => (
                  <option
                    key={categorie.id}
                    value={categorie.id}
                  >
                    {categorie.nom}
                  </option>
                ))}
              </select>

              <select
                value={filters.marque_id}
                onChange={(event) =>
                  handleFilterChange(
                    "marque_id",
                    event.target.value
                  )
                }
                disabled={loadingReferentiel}
                className="input py-2 text-sm disabled:cursor-not-allowed disabled:bg-gray-100"
              >
                <option value="">
                  {loadingReferentiel
                    ? "Chargement des marques..."
                    : "Toutes les marques"}
                </option>

                {marques.map((marque) => (
                  <option
                    key={marque.id}
                    value={marque.id}
                  >
                    {marque.nom}
                  </option>
                ))}
              </select>

              <select
                value={filters.actif}
                onChange={(event) =>
                  handleFilterChange(
                    "actif",
                    event.target.value
                  )
                }
                className="input py-2 text-sm"
              >
                <option value="">
                  Tous les statuts
                </option>

                <option value="true">
                  Actifs
                </option>

                <option value="false">
                  Inactifs
                </option>
              </select>

              <select
                value={filters.en_promotion}
                onChange={(event) =>
                  handleFilterChange(
                    "en_promotion",
                    event.target.value
                  )
                }
                className="input py-2 text-sm"
              >
                <option value="">
                  Tous les produits
                </option>

                <option value="true">
                  En promotion
                </option>

                <option value="false">
                  Sans promotion
                </option>
              </select>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={filters.stock_faible}
                  onChange={(event) =>
                    handleFilterChange(
                      "stock_faible",
                      event.target.checked
                    )
                  }
                  className="h-4 w-4 rounded border-gray-300 text-accent-600 focus:ring-accent-500"
                />

                Stock faible
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={filters.rupture_stock}
                  onChange={(event) =>
                    handleFilterChange(
                      "rupture_stock",
                      event.target.checked
                    )
                  }
                  className="h-4 w-4 rounded border-gray-300 text-accent-600 focus:ring-accent-500"
                />

                Rupture de stock
              </label>

              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn-ghost btn-sm text-gray-500"
                >
                  <X size={14} />
                  Réinitialiser
                </button>

                <button
                  type="button"
                  onClick={applyFilters}
                  className="btn-primary btn-sm"
                >
                  <Filter size={14} />
                  Appliquer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Contenu */}
      {loading ? (
        <LoadingSpinner />
      ) : produits.length === 0 ? (
        <div className="card p-12 text-center">
          <Package
            size={48}
            className="mx-auto mb-4 text-gray-300"
          />

          <h3 className="mb-2 text-lg font-semibold text-gray-700">
            Aucun produit trouvé
          </h3>

          <p className="mb-4 text-sm text-gray-500">
            Modifiez vos critères de recherche ou
            ajoutez un nouveau produit.
          </p>

          <Link
            to="/produits/new"
            className="btn-primary"
          >
            <Plus size={16} />
            Ajouter un produit
          </Link>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>Référence</th>
                  <th>Catégorie</th>
                  <th>Marque</th>
                  <th className="text-right">
                    Prix HT
                  </th>
                  <th className="text-right">
                    Prix TTC
                  </th>
                  <th className="text-right">
                    Stock
                  </th>
                  <th>État stock</th>
                  <th>Statut</th>
                  <th className="text-right">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {produits.map((produit) => {
                  const stockBadge =
                    getStockBadge(produit);

                  const displayedPrice =
                    getDisplayedPrice(produit);

                  return (
                    <tr key={produit.id}>
                      <td>
                        <div className="flex min-w-[220px] items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
                            <ProduitImage
                              produit={produit}
                              className="h-full w-full object-cover"
                            />
                          </div>

                          <div className="min-w-0">
                            <Link
                              to={`/produits/${produit.id}`}
                              className="block truncate font-medium text-gray-900 transition-colors hover:text-accent-600"
                            >
                              {produit.nom}
                            </Link>

                            {produit.code_barre && (
                              <p className="mt-0.5 flex items-center gap-1 truncate font-mono text-xs text-gray-500">
                                <Barcode size={12} />
                                {produit.code_barre}
                              </p>
                            )}

                            {produit.en_promotion && (
                              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-danger-50 px-2 py-0.5 text-[11px] font-medium text-danger-700">
                                <Tag size={11} />
                                Promotion
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className="rounded bg-accent-50 px-2 py-1 font-mono text-xs text-accent-700">
                          {produit.reference || "—"}
                        </span>
                      </td>

                      <td className="text-sm text-gray-600">
                        {produit.categorie_nom || "—"}
                      </td>

                      <td className="text-sm text-gray-600">
                        {produit.marque_nom || "—"}
                      </td>

                      <td className="text-right">
                        <div className="font-mono text-sm">
                          {formatPrice(displayedPrice)} DH
                        </div>

                        {produit.en_promotion &&
                          displayedPrice !==
                          Number(
                            produit.prix_vente || 0
                          ) && (
                            <div className="font-mono text-xs text-gray-400 line-through">
                              {formatPrice(
                                produit.prix_vente
                              )}{" "}
                              DH
                            </div>
                          )}
                      </td>

                      <td className="text-right font-mono text-sm font-medium text-primary-600">
                        {formatPrice(
                          getPrixTtc({
                            ...produit,
                            prix_vente:
                              displayedPrice,
                          })
                        )}{" "}
                        DH
                      </td>

                      <td className="text-right">
                        <span className="font-medium text-gray-900">
                          {Number(
                            produit.quantite || 0
                          ).toLocaleString("fr-FR")}
                        </span>

                        {produit.unite_abreviation && (
                          <span className="ml-1 text-xs text-gray-500">
                            {
                              produit.unite_abreviation
                            }
                          </span>
                        )}
                      </td>

                      <td>
                        <span
                          className={cn(
                            "badge inline-flex items-center gap-1",
                            stockBadge.className
                          )}
                        >
                          {stockBadge.alert && (
                            <ShieldAlert size={13} />
                          )}

                          {stockBadge.label}
                        </span>
                      </td>

                      <td>
                        <StatusBadge
                          status={
                            produit.actif
                              ? "ACTIF"
                              : "INACTIF"
                          }
                        />
                      </td>

                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            to={`/produits/${produit.id}`}
                            className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-accent-600"
                            title="Voir les détails"
                          >
                            <Eye size={16} />
                          </Link>

                          <Link
                            to={`/produits/${produit.id}/edit`}
                            className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-warning-50 hover:text-warning-600"
                            title="Modifier"
                          >
                            <Edit size={16} />
                          </Link>

                          <Link
                            to={`/produits/${produit.id}?labels=1`}
                            className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-primary-50 hover:text-primary-600"
                            title="Imprimer étiquettes"
                          >
                            <Printer size={16} />
                          </Link>

                          <button
                            type="button"
                            onClick={() =>
                              setToggleDialog({
                                open: true,
                                produit,
                              })
                            }
                            className={cn(
                              "rounded-lg p-1.5 transition-colors",
                              produit.actif
                                ? "text-gray-500 hover:bg-warning-50 hover:text-warning-600"
                                : "text-success-600 hover:bg-success-50"
                            )}
                            title={
                              produit.actif
                                ? "Désactiver"
                                : "Activer"
                            }
                          >
                            {produit.actif ? (
                              <Pause size={16} />
                            ) : (
                              <Play size={16} />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (produit.actif) {
                                setDeactivateFallbackDialog({
                                  open: true,
                                  produit,
                                  reason: "",
                                });
                              } else {
                                setRemoveDialog({
                                  open: true,
                                  produit,
                                });
                              }
                            }}
                            className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-danger-50 hover:text-danger-600"
                            title={
                              produit.actif
                                ? "Désactiver le produit"
                                : "Supprimer définitivement"
                            }
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col gap-3 border-t border-gray-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <p className="text-sm text-gray-500">
                Page {pagination.page} sur{" "}
                {pagination.totalPages}
              </p>

              <select
                value={pagination.pageSize}
                onChange={(event) =>
                  changePageSize(
                    Number(event.target.value)
                  )
                }
                className="input w-auto py-1.5 text-sm"
              >
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
                <option value={100}>
                  100 / page
                </option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={() =>
                  goToPage(
                    pagination.page - 1
                  )
                }
                disabled={pagination.page <= 1}
                className="btn-ghost btn-sm disabled:cursor-not-allowed disabled:opacity-40"
                title="Page précédente"
              >
                <ChevronLeft size={16} />
              </button>

              <button
                type="button"
                onClick={() =>
                  goToPage(
                    pagination.page + 1
                  )
                }
                disabled={
                  pagination.page >=
                  pagination.totalPages
                }
                className="btn-ghost btn-sm disabled:cursor-not-allowed disabled:opacity-40"
                title="Page suivante"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={toggleDialog.open}
        onClose={() => {
          if (!actionLoading) {
            setToggleDialog({
              open: false,
              produit: null,
            });
          }
        }}
        onConfirm={handleToggleActif}
        title={
          toggleDialog.produit?.actif
            ? "Désactiver ce produit ?"
            : "Activer ce produit ?"
        }
        message={`Produit : ${toggleDialog.produit?.nom || ""
          }`}
        confirmLabel={
          actionLoading
            ? "Traitement..."
            : toggleDialog.produit?.actif
              ? "Désactiver"
              : "Activer"
        }
      />

      <ConfirmDialog
        open={removeDialog.open}
        onClose={() => {
          if (!actionLoading) {
            setRemoveDialog({
              open: false,
              produit: null,
            });
          }
        }}
        onConfirm={handleRemove}
        title="Supprimer définitivement ce produit ?"
        message={`Cette action est irréversible. Produit : ${removeDialog.produit?.nom || ""
          }`}
        confirmLabel={
          actionLoading
            ? "Suppression..."
            : "Supprimer"
        }
        isDanger
      />
      <ConfirmDialog
        open={deactivateFallbackDialog.open}
        onClose={() => {
          if (!actionLoading) {
            setDeactivateFallbackDialog({
              open: false,
              produit: null,
              reason: "",
            });
          }
        }}
        onConfirm={handleFallbackDeactivate}
        title="Désactiver ce produit ?"
        message={`Le produit « ${deactivateFallbackDialog.produit?.nom || ""
          } » ne pourra plus être utilisé dans les nouvelles opérations.`}
        confirmLabel={
          actionLoading
            ? "Désactivation..."
            : "Désactiver"
        }
      />
    </div>
  );
}
