import { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate, useParams, Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Package,
  Edit,
  Trash2,
  Pause,
  Play,
  ShieldAlert,
  Barcode,
  Tag,
  Truck,
  Percent,
  ImageIcon,
  Printer,
} from "lucide-react";
import { produitsApi } from "../api/produits";
import LoadingSpinner from "../components/shared/LoadingSpinner";
import ConfirmDialog from "../components/shared/ConfirmDialog";
import toast from "react-hot-toast";
import { cn } from "../lib/utils";
import { convertFileSrc } from "@tauri-apps/api/core";



export default function ProduitDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [produit, setProduit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toggleDialog, setToggleDialog] = useState(false);
  const [removeDialog, setRemoveDialog] = useState(false);
  const [showLabelPrinter, setShowLabelPrinter] = useState(false);
  const [labelCopies, setLabelCopies] = useState(1);
  const [priceHistory, setPriceHistory] = useState([]);

  // const fetchProduit = async () => {
  //   try {
  //     const res = await produitsApi.getById(id);
  //     setProduit(res.data);
  //   } catch {
  //     toast.error("Produit introuvable");
  //     navigate("/produits");
  //   } finally {
  //     setLoading(false);
  //   }
  // };

  const fetchProduit = useCallback(async () => {
    setLoading(true);

    try {
      const [response, historyResponse] = await Promise.all([
        produitsApi.getById(id),
        produitsApi.getPriceHistory(id),
      ]);

      const produitData = response?.data;
      const historyData = historyResponse?.data || [];

      console.log("Produit reçu :", produitData);
      console.log(
        "Promotion active reçue :",
        produitData?.promotion_active
      );
      console.log(
        "Toutes les promotions :",
        produitData?.promotions
      );

      if (!produitData?.id) {
        throw new Error("Produit introuvable");
      }

      setProduit(produitData);
      setPriceHistory(Array.isArray(historyData) ? historyData : []);
    } catch (error) {
      console.error("Erreur chargement produit :", error);

      toast.error(
        typeof error === "string"
          ? error
          : error?.message || "Produit introuvable"
      );

      setProduit(null);
      setPriceHistory([]);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProduit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (searchParams.get("labels") === "1") {
      setShowLabelPrinter(true);
    }
  }, [searchParams]);

  const handleToggleActif = async () => {
    try {
      await produitsApi.delete(id);

      toast.success(
        produit.actif
          ? "Produit désactivé avec succès"
          : "Produit activé avec succès"
      );

      setToggleDialog(false);
      fetchProduit();
    } catch {
      toast.error("Erreur lors du changement de statut");
    }
  };

  const handleRemove = async () => {
    try {
      await produitsApi.remove(id);
      toast.success("Produit supprimé définitivement");
      navigate("/produits");
    } catch {
      toast.error("Erreur lors de la suppression");
    }
  };

  const formatPrice = (value) =>
    Number(value || 0).toLocaleString("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatDate = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("fr-FR").format(date);
  };

  const formatDateTime = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return formatDate(value);
    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(date);
  };

  const renderPriceChange = (history, label, oldKey, newKey, suffix = " DH") => {
    const oldValue = Number(history?.[oldKey] || 0);
    const newValue = Number(history?.[newKey] || 0);

    if (Math.abs(oldValue - newValue) <= 0.0001) {
      return null;
    }

    return (
      <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
        {label}: {formatPrice(oldValue)}{suffix} -&gt; {formatPrice(newValue)}{suffix}
      </span>
    );
  };

  const calculations = useMemo(() => {
    if (!produit) {
      return {
        prixTtc: 0,
        marge: 0,
        margePercent: 0,
        valeurStock: 0,
      };
    }

    const prixAchat = Number(
      produit.prix_achat || 0
    );

    const prixVenteNormal = Number(
      produit.prix_vente || 0
    );

    const promotion =
      produit.promotion_active || null;

    const prixPromotionnel = promotion
      ? Number(promotion.prix || 0) > 0
        ? Number(promotion.prix)
        : prixVenteNormal -
        (prixVenteNormal *
          Number(
            promotion.pourcentage || 0
          )) /
        100
      : 0;

    const hasActivePromotion = Boolean(
      promotion &&
      prixPromotionnel > 0 &&
      prixPromotionnel < prixVenteNormal
    );

    const prixVente = hasActivePromotion
      ? prixPromotionnel
      : prixVenteNormal;

    const tva = Number(produit.tva || 0);
    const quantite = Number(
      produit.quantite || 0
    );

    const prixTtc =
      prixVente +
      prixVente * (tva / 100);

    const marge = prixVente - prixAchat;

    const margePercent =
      prixAchat > 0
        ? (marge / prixAchat) * 100
        : 0;

    const valeurStock =
      quantite * prixAchat;

    return {
      prixTtc,
      marge,
      margePercent,
      valeurStock,
    };
  }, [produit]);

  const stockStatus = useMemo(() => {
    if (!produit) return null;

    const qte = Number(produit.quantite || 0);
    const seuil = Number(produit.seuil_min || 0);

    if (qte <= 0) {
      return {
        label: "Rupture",
        className: "bg-danger-50 text-danger-700",
        alert: true,
      };
    }

    if (seuil > 0 && qte <= seuil) {
      return {
        label: "Stock faible",
        className: "bg-warning-50 text-warning-700",
        alert: true,
      };
    }

    return {
      label: "Disponible",
      className: "bg-success-50 text-success-700",
      alert: false,
    };
  }, [produit]);

  if (loading) return <LoadingSpinner />;
  if (!produit) return null;

  const promotion = produit.promotion_active || null;

  const prixVenteNormal = Number(
    produit.prix_vente || 0
  );

  const prixPromotionnel = promotion
    ? Number(promotion.prix || 0) > 0
      ? Number(promotion.prix)
      : prixVenteNormal -
      (prixVenteNormal *
        Number(promotion.pourcentage || 0)) /
      100
    : 0;

  const hasActivePromotion = Boolean(
    promotion &&
    prixPromotionnel > 0 &&
    prixPromotionnel < prixVenteNormal
  );

  const prixVenteApplique = hasActivePromotion
    ? prixPromotionnel
    : prixVenteNormal;

  const imagePath =
    produit?.image_principale ||
    produit?.images?.find((image) => image.is_principal)?.image_path ||
    produit?.images?.[0]?.image_path ||
    "";

  const imageSrc = imagePath
    ? convertFileSrc(imagePath)
    : null;

  const fournisseurPrincipal =
    produit.fournisseurs?.find(
      (item) => item.is_default
    ) ||
    produit.fournisseurs?.[0] ||
    null;

  const barcodeValue = produit.code_barre || produit.reference || String(produit.id);

  const handlePrintLabels = () => {
    window.print();
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/produits")}
            className="btn-ghost p-2 rounded-lg text-primary-600"
          >
            <ArrowLeft size={20} />
          </button>

          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
            {imageSrc ? (
              <img
                src={imageSrc}
                alt={produit.nom}
                className="h-full w-full object-cover"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            ) : (
              <Package
                size={22}
                className="text-primary-600"
              />
            )}
          </div>

          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">
                {produit.nom}
              </h1>

              {produit.actif ? (
                <span className="badge bg-success-50 text-success-700">Actif</span>
              ) : (
                <span className="badge bg-gray-100 text-gray-700">Inactif</span>
              )}
            </div>

            <p className="text-gray-500 text-sm mt-0.5 font-mono">
              {produit.reference || "—"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setShowLabelPrinter(true)} className="btn-secondary">
            <Printer size={16} />
            Étiquettes
          </button>

          <Link to={`/produits/${produit.id}/edit`} className="btn-secondary">
            <Edit size={16} />
            Modifier
          </Link>

          <button onClick={() => setToggleDialog(true)} className="btn-secondary">
            {produit.actif ? <Pause size={16} /> : <Play size={16} />}
            {produit.actif ? "Désactiver" : "Activer"}
          </button>

          <button
            onClick={() => setRemoveDialog(true)}
            className="btn-ghost text-danger-600 hover:bg-danger-50"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 border-b border-gray-100 pb-2">
              Informations générales
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
              <div>
                <p className="text-gray-500">Nom</p>
                <p className="font-semibold text-gray-900">{produit.nom}</p>
              </div>

              <div>
                <p className="text-gray-500">Référence</p>
                <p className="font-mono text-gray-900">{produit.reference || "—"}</p>
              </div>

              <div>
                <p className="text-gray-500">Catégorie</p>
                <p className="font-medium text-gray-900 flex items-center gap-2">
                  <Tag size={14} />
                  {produit.categorie_nom || "—"}
                </p>
              </div>

              <div>
                <p className="text-gray-500">Marque</p>
                <p className="font-medium text-gray-900">{produit.marque_nom || "—"}</p>
              </div>

              <div>
                <p className="text-gray-500">Unité</p>
                <p className="font-medium text-gray-900">{produit.unite_nom || "—"}</p>
              </div>

              <div>
                <p className="text-gray-500">Code-barres</p>
                <p className="font-mono text-gray-900 flex items-center gap-2">
                  <Barcode size={14} />
                  {produit.code_barre || "—"}
                </p>
              </div>
            </div>

            {produit.description && (
              <div className="mt-6 pt-4 border-t border-gray-100">
                <p className="text-sm text-gray-500 mb-2">Description</p>
                <p className="text-sm text-gray-800 whitespace-pre-wrap">
                  {produit.description}
                </p>
              </div>
            )}
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 border-b border-gray-100 pb-2">
              Tarification
            </h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-5 text-sm">
              <div>
                <p className="text-gray-500">Prix achat</p>
                <p className="font-semibold text-gray-900 text-lg">
                  {formatPrice(produit.prix_achat)} DH
                </p>
              </div>

              <div>
                <p className="text-gray-500">
                  Prix vente HT
                </p>

                <p className="font-semibold text-primary-600 text-lg">
                  {formatPrice(prixVenteApplique)} DH
                </p>

                {hasActivePromotion && (
                  <p className="text-xs text-gray-400 line-through">
                    {formatPrice(produit.prix_vente)} DH
                  </p>
                )}
              </div>

              <div>
                <p className="text-gray-500">TVA</p>
                <p className="font-semibold text-gray-900 text-lg">
                  {produit.tva || 0}%
                </p>
              </div>

              <div>
                <p className="text-gray-500">Prix TTC</p>
                <p className="font-semibold text-success-600 text-lg">
                  {formatPrice(calculations.prixTtc)} DH
                </p>
              </div>

              <div>
                <p className="text-gray-500">Prix gros</p>
                <p className="font-semibold text-gray-900">
                  {formatPrice(produit.prix_gros)} DH
                </p>
              </div>

              <div>
                <p className="text-gray-500">
                  Prix promo
                </p>

                <p className="font-semibold text-danger-600">
                  {hasActivePromotion
                    ? `${formatPrice(
                      prixPromotionnel
                    )} DH`
                    : "—"}
                </p>
              </div>

              <div>
                <p className="text-gray-500">Marge brute</p>
                <p className="font-semibold text-success-600">
                  {formatPrice(calculations.marge)} DH
                </p>
              </div>

              <div>
                <p className="text-gray-500">Marge %</p>
                <p className="font-semibold text-success-600">
                  {calculations.margePercent.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 border-b border-gray-100 pb-2">
              Historique des prix
            </h2>

            {priceHistory.length > 0 ? (
              <div className="space-y-3">
                {priceHistory.map((history) => {
                  const changes = [
                    renderPriceChange(history, "Achat", "prix_achat_old", "prix_achat_new"),
                    renderPriceChange(history, "Vente HT", "prix_vente_old", "prix_vente_new"),
                    renderPriceChange(history, "Gros", "prix_gros_old", "prix_gros_new"),
                    renderPriceChange(history, "TVA", "tva_old", "tva_new", " %"),
                  ].filter(Boolean);

                  return (
                    <div key={history.id} className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-gray-900">
                          {formatDateTime(history.created_at)}
                        </p>
                        <span className="text-xs text-gray-500">
                          {changes.length} changement{changes.length > 1 ? "s" : ""}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {changes.length > 0 ? changes : (
                          <span className="text-sm text-gray-500">Aucun changement détecté.</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                Aucun changement de prix enregistré pour ce produit.
              </p>
            )}
          </div>

          <div className="card p-6">
            <h2 className="mb-4 flex items-center gap-2 border-b border-gray-100 pb-2 text-lg font-semibold text-gray-900">
              <Percent size={18} />
              Promotion
            </h2>

            {promotion ? (
              <div className="grid grid-cols-1 gap-5 text-sm md:grid-cols-4">
                <div>
                  <p className="text-gray-500">
                    Nom
                  </p>

                  <p className="font-semibold text-gray-900">
                    {promotion.nom || "—"}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">
                    Prix promotionnel
                  </p>

                  <p className="font-semibold text-danger-600">
                    {formatPrice(
                      prixPromotionnel
                    )}{" "}
                    DH
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">
                    Pourcentage
                  </p>

                  <p className="font-medium text-gray-900">
                    {Number(
                      promotion.pourcentage || 0
                    ) > 0
                      ? `${Number(
                        promotion.pourcentage
                      ).toFixed(2)} %`
                      : "—"}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">
                    Statut
                  </p>

                  <span className="badge bg-success-50 text-success-700">
                    Active
                  </span>
                </div>

                <div>
                  <p className="text-gray-500">
                    Date début
                  </p>

                  <p className="font-medium text-gray-900">
                    {formatDate(
                      promotion.date_debut
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">
                    Date fin
                  </p>

                  <p className="font-medium text-gray-900">
                    {formatDate(
                      promotion.date_fin
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                Aucune promotion active pour ce produit.
              </p>
            )}
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 border-b border-gray-100 pb-2 flex items-center gap-2">
              <Truck size={18} />
              Fournisseur
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
              <div>
                <p className="text-gray-500">Fournisseur principal</p>
                <p className="font-medium text-gray-900">
                  {fournisseurPrincipal?.fournisseur_nom || "—"}
                </p>
              </div>

              <div>
                <p className="text-gray-500">Référence fournisseur</p>
                <p className="font-mono text-gray-900">
                  {fournisseurPrincipal?.reference_fournisseur || "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div
            className={cn(
              "card p-5 space-y-4 border-t-4",
              stockStatus.alert ? "border-t-danger-500" : "border-t-primary-500"
            )}
          >
            <div className="flex justify-between items-start">
              <h3 className="font-semibold text-gray-900">État du stock</h3>
              {stockStatus.alert && (
                <ShieldAlert
                  size={20}
                  className="text-danger-500"
                  title="Alerte stock"
                />
              )}
            </div>

            <div className="text-center py-4 bg-gray-50 rounded-lg">
              <span className="text-3xl font-bold text-gray-900">
                {produit.quantite}
              </span>
              <p className="text-sm text-gray-500 mt-1">
                {produit.unite_abreviation ||
                  produit.unite_nom ||
                  "unité"}{" "}
                en stock
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t border-gray-100 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Statut</span>
                <span className={cn("badge", stockStatus.className)}>
                  {stockStatus.label}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-500">Seuil minimum</span>
                <span className="font-medium text-gray-900">
                  {produit.seuil_min}
                </span>
              </div>

              <div className="flex justify-between font-semibold pt-2 border-t border-gray-100">
                <span className="text-gray-800">Valeur stock</span>
                <span className="text-primary-600">
                  {formatPrice(calculations.valeurStock)} DH
                </span>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <ImageIcon size={18} />
              Image produit
            </h3>

            <div className="h-56 overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
              {imageSrc ? (
                <img
                  src={imageSrc}
                  alt={produit.nom}
                  className="h-full w-full object-contain"
                  onError={(event) => {
                    console.error("Image produit introuvable :", imagePath);
                    event.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <ImageIcon
                    size={48}
                    className="text-gray-300"
                  />
                </div>
              )}
            </div>

            {produit.image_path && (
              <p className="text-xs text-gray-500 mt-3 break-all">
                {produit.image_path}
              </p>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={toggleDialog}
        onClose={() => setToggleDialog(false)}
        onConfirm={handleToggleActif}
        title={produit.actif ? "Désactiver ce produit ?" : "Activer ce produit ?"}
        message={`Produit : ${produit.nom}`}
        confirmLabel={produit.actif ? "Désactiver" : "Activer"}
      />

      <ConfirmDialog
        open={removeDialog}
        onClose={() => setRemoveDialog(false)}
        onConfirm={handleRemove}
        title="Supprimer définitivement ce produit ?"
        message={`Cette action est définitive. Produit : ${produit.nom}`}
        confirmLabel="Supprimer"
        isDanger
      />

      {showLabelPrinter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4">
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="hide-on-print flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Impression étiquettes</h2>
                <p className="text-sm text-gray-500">Prévisualisez et imprimez les étiquettes code-barres.</p>
              </div>
              <button onClick={() => setShowLabelPrinter(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                Fermer
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 bg-gray-50 p-5 md:grid-cols-[220px_1fr]">
              <div className="hide-on-print space-y-4">
                <div>
                  <label className="label">Nombre d'étiquettes</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={labelCopies}
                    onChange={(event) => setLabelCopies(Math.max(1, Math.min(100, Number(event.target.value || 1))))}
                    className="input"
                  />
                </div>
                <div className="rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-600">
                  <p className="mb-1 font-semibold text-gray-900">Code imprimé</p>
                  <p className="break-all font-mono">{barcodeValue}</p>
                </div>
                <button onClick={handlePrintLabels} className="btn btn-primary w-full">
                  <Printer size={18} /> Imprimer
                </button>
              </div>

              <div className="barcode-label-print-area max-h-[70vh] overflow-y-auto rounded-xl border border-gray-200 bg-white p-4">
                <div className="print-label-grid grid grid-cols-2 gap-3">
                  {Array.from({ length: labelCopies }).map((_, index) => (
                    <div key={index} className="barcode-label rounded-lg border border-gray-300 bg-white p-3 text-center">
                      <div className="line-clamp-2 text-[11px] font-bold uppercase leading-tight">{produit.nom}</div>
                      <div className="barcode-bars mt-2" />
                      <div className="mt-1 font-mono text-xs tracking-widest">{barcodeValue}</div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-gray-600">
                        <span className="truncate">{produit.reference || '-'}</span>
                        <span className="font-bold text-gray-900">{formatPrice(calculations.prixTtc)} DH</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
