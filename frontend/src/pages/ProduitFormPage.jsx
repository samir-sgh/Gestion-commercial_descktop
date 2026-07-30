import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ArrowLeft,
  Save,
  Loader2,
  RefreshCw,
  Package,
  Barcode,
  Image as ImageIcon,
  Plus,
  X,
  AlertTriangle,
  Eye,
  Edit,
} from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import toast from "react-hot-toast";

import { produitsApi } from "../api/produits";
import fournisseursApi from "../api/fournisseurs";
import referentielApi from "../api/referentiel";
import LoadingSpinner from "../components/shared/LoadingSpinner";
import { cn } from "../lib/utils";

const createEmptyForm = () => ({
  nom: "",
  reference: "",
  description: "",

  categorie_id: "",
  marque_id: "",
  unite_id: "",
  depot_id: "",

  tva: "20",
  prix_achat: "",
  prix_vente: "",
  prix_gros: "",

  quantite: "0",
  seuil_min: "0",

  code_barre: "",
  image_path: "",
  images: [],

  fournisseur_id: "",
  reference_fournisseur: "",
  prix_achat_fournisseur: "",
  delai_livraison: "",

  promotion_active: false,
  promotion_nom: "",
  prix_promo: "",
  pourcentage_promo: "",
  date_debut_promo: "",
  date_fin_promo: "",
});

const createEmptyFournisseur = () => ({
  nom: "",
  type: "ENTREPRISE",
  email: "",
  telephone: "",
  delai_livraison: "",
});

const getErrorMessage = (error, fallback) => {
  if (typeof error === "string") {
    return error;
  }

  return error?.message || fallback;
};

const optionalNumber = (value) => {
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

const optionalText = (value) => {
  const normalized = String(value ?? "").trim();
  return normalized || null;
};

export default function ProduitFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const isEdit = Boolean(id);

  const [form, setForm] = useState(createEmptyForm);
  const [errors, setErrors] = useState({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [duplicateProduct, setDuplicateProduct] = useState(null);
  const [importingImage, setImportingImage] =
    useState(false);

  const [referentielLoading, setReferentielLoading] =
    useState(true);

  const [categories, setCategories] = useState([]);
  const [marques, setMarques] = useState([]);
  const [unites, setUnites] = useState([]);
  const [depots, setDepots] = useState([]);
  const [fournisseurs, setFournisseurs] =
    useState([]);

  const [showNewCategorie, setShowNewCategorie] = useState(false);
  const [showNewMarque, setShowNewMarque] = useState(false);
  const [showNewDepot, setShowNewDepot] = useState(false);
  const [showNewFournisseur, setShowNewFournisseur] = useState(false);

  const [newCategorie, setNewCategorie] = useState("");
  const [newMarque, setNewMarque] = useState("");
  const [newFournisseur, setNewFournisseur] = useState(createEmptyFournisseur);
  const [newDepot, setNewDepot] = useState({
    nom: "",
    adresse: "",
    telephone: "",
    responsable: "",
  });

  const [creatingReferentiel, setCreatingReferentiel] = useState(false);

  const loadReferentiel = useCallback(async () => {
    setReferentielLoading(true);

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

      setUnites(
        Array.isArray(data.unites)
          ? data.unites
          : []
      );

      setDepots(
        Array.isArray(data.depots)
          ? data.depots
          : []
      );

      setFournisseurs(
        Array.isArray(data.fournisseurs)
          ? data.fournisseurs
          : []
      );
    } catch (error) {
      console.error(
        "Erreur chargement référentiel :",
        error
      );

      toast.error(
        getErrorMessage(
          error,
          "Impossible de charger le référentiel"
        )
      );
    } finally {
      setReferentielLoading(false);
    }
  }, []);

  const loadProduit = useCallback(async () => {
    if (!isEdit) {
      return;
    }

    try {
      const response = await produitsApi.getById(id);
      const produit = response?.data;

      if (!produit?.id) {
        throw new Error("Produit introuvable");
      }

      const fournisseurPrincipal =
        produit.fournisseurs?.find(
          (fournisseur) => fournisseur.is_default
        ) ||
        produit.fournisseurs?.[0] ||
        null;

      const promotion =
        produit.promotion_active || null;

      const imagePrincipale =
        produit.image_principale ||
        produit.images?.find(
          (image) => image.is_principal
        )?.image_path ||
        produit.images?.[0]?.image_path ||
        "";

      const productImages = Array.isArray(produit.images)
        ? produit.images.map((image, index) => ({
          image_path: image.image_path,
          ordre: image.ordre || index + 1,
          is_principal: Boolean(image.is_principal),
        }))
        : [];

      setForm({
        nom: produit.nom || "",
        reference: produit.reference || "",
        description: produit.description || "",

        categorie_id:
          produit.categorie_id != null
            ? String(produit.categorie_id)
            : "",

        marque_id:
          produit.marque_id != null
            ? String(produit.marque_id)
            : "",

        unite_id:
          produit.unite_id != null
            ? String(produit.unite_id)
            : "",

        depot_id:
          produit.depot_id != null
            ? String(produit.depot_id)
            : "",

        tva: String(produit.tva ?? 20),
        prix_achat: String(
          produit.prix_achat ?? ""
        ),
        prix_vente: String(
          produit.prix_vente ?? ""
        ),
        prix_gros: String(
          produit.prix_gros ?? ""
        ),

        quantite: String(produit.quantite ?? 0),
        seuil_min: String(
          produit.seuil_min ?? 0
        ),

        code_barre: produit.code_barre || "",
        image_path: imagePrincipale,
        images: productImages.length > 0
          ? productImages
          : imagePrincipale
            ? [
              {
                image_path: imagePrincipale,
                ordre: 1,
                is_principal: true,
              },
            ]
            : [],

        fournisseur_id:
          fournisseurPrincipal?.fournisseur_id != null
            ? String(
              fournisseurPrincipal.fournisseur_id
            )
            : "",

        reference_fournisseur:
          fournisseurPrincipal?.reference_fournisseur ||
          "",

        prix_achat_fournisseur:
          fournisseurPrincipal?.prix_achat != null
            ? String(
              fournisseurPrincipal.prix_achat
            )
            : "",

        delai_livraison:
          fournisseurPrincipal?.delai_livraison !=
            null
            ? String(
              fournisseurPrincipal.delai_livraison
            )
            : "",

        promotion_active: Boolean(promotion),

        promotion_nom:
          promotion?.nom || "",

        prix_promo:
          promotion?.prix > 0
            ? String(promotion.prix)
            : "",

        pourcentage_promo:
          promotion?.pourcentage > 0
            ? String(promotion.pourcentage)
            : "",

        date_debut_promo:
          promotion?.date_debut || "",

        date_fin_promo:
          promotion?.date_fin || "",
      });
    } catch (error) {
      console.error(
        "Erreur chargement produit :",
        error
      );

      toast.error(
        getErrorMessage(
          error,
          "Produit introuvable"
        )
      );

      navigate("/produits", {
        replace: true,
      });
    }
  }, [id, isEdit, navigate]);

  useEffect(() => {
    const initialize = async () => {
      setLoading(true);

      await loadReferentiel();

      if (isEdit) {
        await loadProduit();
      }

      setLoading(false);
    };

    initialize();
  }, [
    isEdit,
    loadProduit,
    loadReferentiel,
  ]);

  const handleChange = (event) => {
    const {
      name,
      value,
      type,
      checked,
    } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]:
        type === "checkbox"
          ? checked
          : value,
    }));

    if (name === "reference" || name === "code_barre") {
      setDuplicateProduct(null);
    }

    if (errors[name]) {
      setErrors((previous) => ({
        ...previous,
        [name]: "",
      }));
    }
  };

  const handlePromotionChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => {
      if (name === "prix_promo") {
        return {
          ...previous,
          prix_promo: value,
          pourcentage_promo: value
            ? ""
            : previous.pourcentage_promo,
        };
      }

      if (name === "pourcentage_promo") {
        return {
          ...previous,
          pourcentage_promo: value,
          prix_promo: value
            ? ""
            : previous.prix_promo,
        };
      }

      return previous;
    });

    setErrors((previous) => ({
      ...previous,
      [name]: "",
    }));
  };

  const generateReference = () => {
    const timestamp = Date.now()
      .toString()
      .slice(-6);

    setForm((previous) => ({
      ...previous,
      reference: `PRD-${timestamp}`,
    }));
  };

  const generateSupplierReference = () => {
    const timestamp = Date.now()
      .toString()
      .slice(-6);

    const prefix = form.reference?.trim() || "FRN";

    setForm((previous) => ({
      ...previous,
      reference_fournisseur: `${prefix}-FOUR-${timestamp}`,
    }));
  };

  const generateCodeBarre = () => {
    const timestamp = Date.now()
      .toString()
      .slice(-10);

    const code = `620${timestamp}`.slice(
      0,
      13
    );

    setForm((previous) => ({
      ...previous,
      code_barre: code,
    }));
  };

  const findDuplicateProduct = async () => {
    const reference = form.reference.trim().toLowerCase();
    const codeBarre = form.code_barre.trim().toLowerCase();
    const searchValue = codeBarre || reference;

    if (!searchValue) {
      return null;
    }

    const response = await produitsApi.getAll({
      search: searchValue,
      page: 1,
      page_size: 10,
    });

    const products = response?.data?.data || response?.data || [];

    return products.find((product) => {
      if (isEdit && String(product.id) === String(id)) {
        return false;
      }

      const productReference = String(product.reference || "").trim().toLowerCase();
      const productBarcode = String(product.code_barre || "").trim().toLowerCase();

      return Boolean(
        (reference && productReference === reference) ||
        (codeBarre && productBarcode === codeBarre)
      );
    }) || null;
  };

  const selectImageFromPc = async () => {
    if (!form.reference.trim()) {
      toast.error(
        "Veuillez saisir ou générer une référence avant d'importer l'image"
      );

      return;
    }

    setImportingImage(true);

    try {
      const selectedFiles = await open({
        multiple: true,
        directory: false,
        filters: [
          {
            name: "Images",
            extensions: [
              "png",
              "jpg",
              "jpeg",
              "webp",
            ],
          },
        ],
      });

      if (!selectedFiles) {
        return;
      }

      const files = Array.isArray(selectedFiles)
        ? selectedFiles
        : [selectedFiles];

      if (files.length === 0) {
        return;
      }

      const copiedImages = [];

      for (const selectedFile of files) {
        const response =
          await produitsApi.copyImage(
            selectedFile,
            form.reference
          );

        const imagePath = response?.data;

        if (!imagePath) {
          throw new Error(
            "Chemin de l'image invalide"
          );
        }

        copiedImages.push(imagePath);
      }

      setForm((previous) => ({
        ...previous,
        image_path: previous.image_path || copiedImages[0],
        images: [
          ...previous.images,
          ...copiedImages.map((imagePath, index) => ({
            image_path: imagePath,
            ordre: previous.images.length + index + 1,
            is_principal:
              previous.images.length === 0 && index === 0,
          })),
        ],
      }));

      toast.success(
        copiedImages.length > 1
          ? "Images importées avec succès"
          : "Image importée avec succès"
      );
    } catch (error) {
      console.error(
        "Erreur import image :",
        error
      );

      toast.error(
        getErrorMessage(
          error,
          "Impossible d'importer l'image"
        )
      );
    } finally {
      setImportingImage(false);
    }
  };

  const setPrincipalImage = (imagePath) => {
    setForm((previous) => ({
      ...previous,
      image_path: imagePath,
      images: previous.images.map((image) => ({
        ...image,
        is_principal: image.image_path === imagePath,
      })),
    }));
  };

  const removeImage = (imagePath) => {
    setForm((previous) => {
      const nextImages = previous.images
        .filter((image) => image.image_path !== imagePath)
        .map((image, index) => ({
          ...image,
          ordre: index + 1,
        }));

      const hasPrincipal = nextImages.some(
        (image) => image.is_principal
      );

      const normalizedImages = nextImages.map((image, index) => ({
        ...image,
        is_principal: hasPrincipal
          ? image.is_principal
          : index === 0,
      }));

      const principalImage = normalizedImages.find(
        (image) => image.is_principal
      );

      return {
        ...previous,
        image_path: principalImage?.image_path || "",
        images: normalizedImages,
      };
    });
  };

  const validate = () => {
    const validationErrors = {};

    if (!form.nom.trim()) {
      validationErrors.nom =
        "Le nom est obligatoire";
    }

    if (!form.reference.trim()) {
      validationErrors.reference =
        "La référence est obligatoire";
    }

    if (form.prix_achat === "") {
      validationErrors.prix_achat =
        "Le prix d'achat est obligatoire";
    } else if (Number(form.prix_achat) < 0) {
      validationErrors.prix_achat =
        "Le prix d'achat est invalide";
    }

    if (form.prix_vente === "") {
      validationErrors.prix_vente =
        "Le prix de vente est obligatoire";
    } else if (Number(form.prix_vente) < 0) {
      validationErrors.prix_vente =
        "Le prix de vente est invalide";
    }

    if (Number(form.prix_gros || 0) < 0) {
      validationErrors.prix_gros =
        "Le prix de gros est invalide";
    }

    if (
      form.prix_achat !== "" &&
      form.prix_vente !== "" &&
      Number(form.prix_vente) <
      Number(form.prix_achat)
    ) {
      validationErrors.prix_vente =
        "Le prix de vente doit être supérieur ou égal au prix d'achat";
    }

    if (Number(form.quantite || 0) < 0) {
      validationErrors.quantite =
        "La quantité est invalide";
    }

    if (Number(form.seuil_min || 0) < 0) {
      validationErrors.seuil_min =
        "Le seuil minimum est invalide";
    }

    const tva = Number(form.tva || 0);

    if (tva < 0 || tva > 100) {
      validationErrors.tva =
        "Le taux de TVA est invalide";
    }

    if (form.promotion_active) {
      const prixPromo = Number(
        form.prix_promo || 0
      );

      const pourcentage = Number(
        form.pourcentage_promo || 0
      );

      if (!form.promotion_nom.trim()) {
        validationErrors.promotion_nom =
          "Le nom de la promotion est obligatoire";
      }

      if (
        prixPromo <= 0 &&
        pourcentage <= 0
      ) {
        validationErrors.prix_promo =
          "Saisissez un prix ou un pourcentage";
      }

      if (
        prixPromo > 0 &&
        pourcentage > 0
      ) {
        validationErrors.prix_promo =
          "Choisissez soit un prix, soit un pourcentage";
      }

      if (
        pourcentage < 0 ||
        pourcentage > 100
      ) {
        validationErrors.pourcentage_promo =
          "Le pourcentage doit être compris entre 0 et 100";
      }

      if (
        prixPromo > 0 &&
        prixPromo >=
        Number(form.prix_vente || 0)
      ) {
        validationErrors.prix_promo =
          "Le prix promotionnel doit être inférieur au prix de vente";
      }

      if (
        form.date_debut_promo &&
        form.date_fin_promo &&
        form.date_fin_promo <
        form.date_debut_promo
      ) {
        validationErrors.date_fin_promo =
          "La date de fin doit être postérieure à la date de début";
      }
    }

    setErrors(validationErrors);

    return (
      Object.keys(validationErrors).length ===
      0
    );
  };

  const buildPromotionPayload = () => {
    if (!form.promotion_active) {
      return null;
    }

    const prix = optionalNumber(
      form.prix_promo
    );

    const pourcentage = optionalNumber(
      form.pourcentage_promo
    );

    return {
      nom: form.promotion_nom.trim(),

      prix:
        prix && prix > 0
          ? prix
          : null,

      pourcentage:
        !prix &&
          pourcentage &&
          pourcentage > 0
          ? pourcentage
          : null,

      date_debut: optionalText(
        form.date_debut_promo
      ),

      date_fin: optionalText(
        form.date_fin_promo
      ),

      active: true,
    };
  };

  const createPayload = () => {
    const fournisseurId = optionalNumber(
      form.fournisseur_id
    );

    const fournisseursPayload = fournisseurId
      ? [
        {
          fournisseur_id: fournisseurId,

          reference_fournisseur:
            optionalText(
              form.reference_fournisseur
            ),

          prix_achat: optionalNumber(
            form.prix_achat_fournisseur
          ),

          delai_livraison:
            optionalNumber(
              form.delai_livraison
            ),

          is_default: true,
        },
      ]
      : [];

    return {
      nom: form.nom.trim(),
      reference: form.reference.trim(),
      description: optionalText(
        form.description
      ),

      categorie_id: optionalNumber(
        form.categorie_id
      ),

      marque_id: optionalNumber(
        form.marque_id
      ),

      unite_id: optionalNumber(
        form.unite_id
      ),

      depot_id: optionalNumber(
        form.depot_id
      ),

      tva: Number(form.tva || 0),
      prix_achat: Number(
        form.prix_achat || 0
      ),
      prix_vente: Number(
        form.prix_vente || 0
      ),
      prix_gros: Number(
        form.prix_gros || 0
      ),

      quantite: Number(
        form.quantite || 0
      ),
      seuil_min: Number(
        form.seuil_min || 0
      ),

      code_barre: optionalText(
        form.code_barre
      ),

      images: form.images,

      fournisseurs: fournisseursPayload,

      promotion: buildPromotionPayload(),
    };
  };

  const updatePayload = () => {
    const fournisseurId = optionalNumber(
      form.fournisseur_id
    );

    return {
      id: Number(id),

    nom: form.nom.trim(),
    reference: form.reference.trim(),
    description: optionalText(
      form.description
    ),

    categorie_id: optionalNumber(
      form.categorie_id
    ),

    marque_id: optionalNumber(
      form.marque_id
    ),

    unite_id: optionalNumber(
      form.unite_id
    ),

    depot_id: optionalNumber(
      form.depot_id
    ),

    tva: Number(form.tva || 0),
    prix_achat: Number(
      form.prix_achat || 0
    ),
    prix_vente: Number(
      form.prix_vente || 0
    ),
    prix_gros: Number(
      form.prix_gros || 0
    ),

    quantite: Number(
      form.quantite || 0
    ),

    seuil_min: Number(
      form.seuil_min || 0
    ),

      code_barre: optionalText(
        form.code_barre
      ),

      images: form.images,

      fournisseurs: fournisseurId
        ? [
          {
            fournisseur_id: fournisseurId,
            reference_fournisseur:
              optionalText(
                form.reference_fournisseur
              ),
            prix_achat: optionalNumber(
              form.prix_achat_fournisseur
            ),
            delai_livraison:
              optionalNumber(
                form.delai_livraison
              ),
            is_default: true,
          },
        ]
        : [],
    };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!validate() || saving) {
      return;
    }

    if (!isEdit) {
      try {
        const duplicate = await findDuplicateProduct();

        if (duplicate) {
          setDuplicateProduct(duplicate);
          toast.error("Ce produit existe déjà");
          return;
        }
      } catch (error) {
        toast.error("Impossible de vérifier les doublons produit");
        return;
      }
    }

    setSaving(true);

    try {
      if (isEdit) {
        await produitsApi.update(
          id,
          updatePayload()
        );

        const promotionPayload =
          form.promotion_active
            ? {
              nom: form.promotion_nom.trim(),
              prix: optionalNumber(form.prix_promo),
              pourcentage: optionalNumber(
                form.pourcentage_promo
              ),
              date_debut: optionalText(
                form.date_debut_promo
              ),
              date_fin: optionalText(
                form.date_fin_promo
              ),
              active: true,
            }
            : null;

        console.log(
          "Promotion envoyée :",
          promotionPayload
        );

        await produitsApi.updatePromotion(
          id,
          promotionPayload
        );

        await produitsApi.updatePromotion(
          id,
          buildPromotionPayload()
        );

        toast.success(
          "Produit modifié avec succès"
        );

        navigate(`/produits/${id}`);
      } else {
        const response =
          await produitsApi.create(
            createPayload()
          );

        const createdId = response?.data;

        if (!createdId) {
          throw new Error(
            "Identifiant du produit créé introuvable"
          );
        }

        toast.success(
          "Produit créé avec succès"
        );

        navigate(
          `/produits/${createdId}`
        );
      }
    } catch (error) {
      console.error(
        "Erreur enregistrement produit :",
        error
      );

      toast.error(
        getErrorMessage(
          error,
          "Erreur lors de l'enregistrement"
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const calculations = useMemo(() => {
    const prixAchat = Number(
      form.prix_achat || 0
    );

    const prixVente = Number(
      form.prix_vente || 0
    );

    const tva = Number(
      form.tva || 0
    );

    const prixPromoFixe = Number(
      form.prix_promo || 0
    );

    const pourcentagePromo = Number(
      form.pourcentage_promo || 0
    );

    const prixVenteApplique =
      form.promotion_active
        ? prixPromoFixe > 0
          ? prixPromoFixe
          : pourcentagePromo > 0
            ? prixVente -
            (prixVente *
              pourcentagePromo) /
            100
            : prixVente
        : prixVente;

    const prixTtc =
      prixVenteApplique +
      prixVenteApplique *
      (tva / 100);

    const marge =
      prixVenteApplique - prixAchat;

    const margePercent =
      prixAchat > 0
        ? (marge / prixAchat) * 100
        : 0;

    return {
      prixTtc,
      marge,
      margePercent,
      prixVenteApplique,
    };
  }, [
    form.prix_achat,
    form.prix_vente,
    form.tva,
    form.promotion_active,
    form.prix_promo,
    form.pourcentage_promo,
  ]);

  const stockStatus = useMemo(() => {
    const quantite = Number(
      form.quantite || 0
    );

    const seuil = Number(
      form.seuil_min || 0
    );

    if (quantite <= 0) {
      return {
        label: "Rupture",
        className:
          "bg-danger-50 text-danger-700",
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
      };
    }

    return {
      label: "Disponible",
      className:
        "bg-success-50 text-success-700",
    };
  }, [
    form.quantite,
    form.seuil_min,
  ]);

  const selectedCategorie = useMemo(
    () =>
      categories.find(
        (item) =>
          String(item.id) ===
          String(form.categorie_id)
      ),
    [categories, form.categorie_id]
  );

  const selectedMarque = useMemo(
    () =>
      marques.find(
        (item) =>
          String(item.id) ===
          String(form.marque_id)
      ),
    [marques, form.marque_id]
  );

  const selectedUnite = useMemo(
    () =>
      unites.find(
        (item) =>
          String(item.id) ===
          String(form.unite_id)
      ),
    [unites, form.unite_id]
  );

  const selectedFournisseur = useMemo(
    () =>
      fournisseurs.find(
        (item) =>
          String(item.id) ===
          String(form.fournisseur_id)
      ),
    [fournisseurs, form.fournisseur_id]
  );

  const formatPrice = (value) =>
    Number(value || 0).toLocaleString(
      "fr-FR",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    );

  if (loading) {
    return <LoadingSpinner />;
  }

  const principalImage = form.images.find(
    (image) => image.is_principal
  );

  const imageSrc = principalImage?.image_path
    ? convertFileSrc(principalImage.image_path)
    : null;

  const handleCreateCategorie = async () => {
    const nom = newCategorie.trim();

    if (!nom) {
      toast.error("Le nom de la catégorie est obligatoire");
      return;
    }

    setCreatingReferentiel(true);

    try {
      const response = await referentielApi.createCategorie({
        nom,
        description: null,
        parent_id: null,
      });

      const createdId = response?.data;

      await loadReferentiel();

      setForm((previous) => ({
        ...previous,
        categorie_id: String(createdId),
      }));

      setNewCategorie("");
      setShowNewCategorie(false);

      toast.success("Catégorie créée avec succès");
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          "Impossible de créer la catégorie"
        )
      );
    } finally {
      setCreatingReferentiel(false);
    }
  };

  const handleCreateMarque = async () => {
    const nom = newMarque.trim();

    if (!nom) {
      toast.error("Le nom de la marque est obligatoire");
      return;
    }

    setCreatingReferentiel(true);

    try {
      const response = await referentielApi.createMarque({
        nom,
        logo: null,
      });

      const createdId = response?.data;

      await loadReferentiel();

      setForm((previous) => ({
        ...previous,
        marque_id: String(createdId),
      }));

      setNewMarque("");
      setShowNewMarque(false);

      toast.success("Marque créée avec succès");
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          "Impossible de créer la marque"
        )
      );
    } finally {
      setCreatingReferentiel(false);
    }
  };

  const handleCreateDepot = async () => {
    const nom = newDepot.nom.trim();

    if (!nom) {
      toast.error("Le nom du dépôt est obligatoire");
      return;
    }

    setCreatingReferentiel(true);

    try {
      const response = await referentielApi.createDepot(newDepot);
      const createdId = response?.data;

      await loadReferentiel();

      setForm((previous) => ({
        ...previous,
        depot_id: String(createdId),
      }));

      setNewDepot({
        nom: "",
        adresse: "",
        telephone: "",
        responsable: "",
      });
      setShowNewDepot(false);

      toast.success("Dépôt créé avec succès");
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          "Impossible de créer le dépôt"
        )
      );
    } finally {
      setCreatingReferentiel(false);
    }
  };

  const handleCreateFournisseur = async () => {
    const nom = newFournisseur.nom.trim();

    if (!nom) {
      toast.error("Le nom du fournisseur est obligatoire");
      return;
    }

    setCreatingReferentiel(true);

    try {
      const response = await fournisseursApi.create({
        nom,
        type: newFournisseur.type || "ENTREPRISE",
        email: optionalText(newFournisseur.email),
        telephone: optionalText(newFournisseur.telephone),
        adresse: null,
        ville: null,
        ice: null,
        rc: null,
        delai_livraison: optionalNumber(newFournisseur.delai_livraison),
      });

      const createdId = response?.data?.id;

      await loadReferentiel();

      setForm((previous) => ({
        ...previous,
        fournisseur_id: createdId ? String(createdId) : previous.fournisseur_id,
        delai_livraison: newFournisseur.delai_livraison || previous.delai_livraison,
      }));

      setNewFournisseur(createEmptyFournisseur());
      setShowNewFournisseur(false);

      toast.success("Fournisseur créé avec succès");
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          "Impossible de créer le fournisseur"
        )
      );
    } finally {
      setCreatingReferentiel(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="btn-ghost rounded-lg p-2"
        >
          <ArrowLeft size={20} />
        </button>

        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {isEdit
              ? "Modifier le produit"
              : "Nouveau produit"}
          </h1>

          <p className="mt-0.5 text-sm text-gray-500">
            {isEdit
              ? form.reference ||
              "Modification du produit"
              : "Création d'un nouveau produit"}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-6 lg:grid-cols-3"
      >
        <div className="space-y-6 lg:col-span-2">
          {duplicateProduct && (
            <section className="rounded-2xl border border-warning-200 bg-warning-50 p-5 shadow-sm">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="flex gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-warning-100 text-warning-700">
                    <AlertTriangle size={22} />
                  </div>
                  <div>
                    <h2 className="font-bold text-warning-900">Ce produit existe déjà</h2>
                    <p className="mt-1 text-sm text-warning-800">
                      Produit trouvé : <span className="font-semibold">{duplicateProduct.nom}</span>
                      {duplicateProduct.reference ? ` (${duplicateProduct.reference})` : ""}.
                    </p>
                    <p className="mt-1 text-sm text-warning-700">
                      Au lieu de créer un doublon, ouvrez sa fiche, modifiez-le ou ajoutez du stock.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDuplicateProduct(null)}
                  className="rounded-lg p-2 text-warning-700 hover:bg-warning-100"
                  title="Fermer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/produits/${duplicateProduct.id}`)}
                  className="btn-primary bg-warning-600 hover:bg-warning-700"
                >
                  <Eye size={16} /> Voir le produit
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/produits/${duplicateProduct.id}/edit`)}
                  className="btn-secondary"
                >
                  <Edit size={16} /> Modifier
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/stock?search=${encodeURIComponent(duplicateProduct.reference || duplicateProduct.nom || "")}`)}
                  className="btn-secondary"
                >
                  <Package size={16} /> Aller au stock
                </button>
              </div>
            </section>
          )}

          {/* Informations générales */}
          <section className="card p-6">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
              Informations générales
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="label">
                  Nom
                  <span className="ml-1 text-danger-500">
                    *
                  </span>
                </label>

                <input
                  name="nom"
                  value={form.nom}
                  onChange={handleChange}
                  className={cn(
                    "input",
                    errors.nom && "input-error"
                  )}
                  placeholder="Nom du produit"
                />

                {errors.nom && (
                  <p className="mt-1 text-xs text-danger-500">
                    {errors.nom}
                  </p>
                )}
              </div>

              <div>
                <label className="label">
                  Référence
                  <span className="ml-1 text-danger-500">
                    *
                  </span>
                </label>

                <div className="flex gap-2">
                  <input
                    name="reference"
                    value={form.reference}
                    onChange={handleChange}
                    className={cn(
                      "input font-mono",
                      errors.reference &&
                      "input-error"
                    )}
                    placeholder="PRD-000001"
                  />

                  <button
                    type="button"
                    onClick={generateReference}
                    className="btn-secondary"
                    title="Générer une référence"
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>

                {errors.reference && (
                  <p className="mt-1 text-xs text-danger-500">
                    {errors.reference}
                  </p>
                )}
              </div>

              <div>
                <label className="label">Catégorie</label>

                <div className="flex gap-2">
                  <select
                    name="categorie_id"
                    value={form.categorie_id}
                    onChange={handleChange}
                    disabled={referentielLoading}
                    className="input"
                  >
                    <option value="">
                      Sélectionner une catégorie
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

                  <button
                    type="button"
                    onClick={() => setShowNewCategorie(true)}
                    className="btn-secondary"
                    title="Ajouter une catégorie"
                  >
                    <Plus size={16} />
                  </button>
                </div>

                {showNewCategorie && (
                  <div className="mt-2 flex gap-2">
                    <input
                      value={newCategorie}
                      onChange={(event) =>
                        setNewCategorie(event.target.value)
                      }
                      className="input"
                      placeholder="Nouvelle catégorie"
                    />

                    <button
                      type="button"
                      onClick={handleCreateCategorie}
                      disabled={creatingReferentiel}
                      className="btn-primary"
                    >
                      Ajouter
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowNewCategorie(false);
                        setNewCategorie("");
                      }}
                      className="btn-secondary"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="label">Marque</label>

                <div className="flex gap-2">
                  <select
                    name="marque_id"
                    value={form.marque_id}
                    onChange={handleChange}
                    disabled={referentielLoading}
                    className="input"
                  >
                    <option value="">
                      Sélectionner une marque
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

                  <button
                    type="button"
                    onClick={() => setShowNewMarque(true)}
                    className="btn-secondary"
                    title="Ajouter une marque"
                  >
                    <Plus size={16} />
                  </button>
                </div>

                {showNewMarque && (
                  <div className="mt-2 flex gap-2">
                    <input
                      value={newMarque}
                      onChange={(event) =>
                        setNewMarque(event.target.value)
                      }
                      className="input"
                      placeholder="Nouvelle marque"
                    />

                    <button
                      type="button"
                      onClick={handleCreateMarque}
                      disabled={creatingReferentiel}
                      className="btn-primary"
                    >
                      Ajouter
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowNewMarque(false);
                        setNewMarque("");
                      }}
                      className="btn-secondary"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="label">
                  Unité
                </label>

                <select
                  name="unite_id"
                  value={form.unite_id}
                  onChange={handleChange}
                  disabled={referentielLoading}
                  className="input"
                >
                  <option value="">
                    Sélectionner une unité
                  </option>

                  {unites.map((unite) => (
                    <option
                      key={unite.id}
                      value={unite.id}
                    >
                      {unite.nom}
                      {unite.abreviation
                        ? ` (${unite.abreviation})`
                        : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">
                  Dépôt
                </label>

                <div className="flex gap-2">
                  <select
                    name="depot_id"
                    value={form.depot_id}
                    onChange={handleChange}
                    disabled={referentielLoading}
                    className="input"
                  >
                    <option value="">
                      Sélectionner un dépôt
                    </option>

                    {depots.map((depot) => (
                      <option
                        key={depot.id}
                        value={depot.id}
                      >
                        {depot.nom}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setShowNewDepot(true)}
                    className="btn-secondary px-3"
                    title="Créer un dépôt"
                  >
                    <Plus size={16} />
                  </button>
                </div>

                {showNewDepot && (
                  <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-3">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <input
                        value={newDepot.nom}
                        onChange={(event) =>
                          setNewDepot((previous) => ({ ...previous, nom: event.target.value }))
                        }
                        className="input bg-white"
                        placeholder="Nom du dépôt"
                      />
                      <input
                        value={newDepot.responsable}
                        onChange={(event) =>
                          setNewDepot((previous) => ({ ...previous, responsable: event.target.value }))
                        }
                        className="input bg-white"
                        placeholder="Responsable"
                      />
                      <input
                        value={newDepot.telephone}
                        onChange={(event) =>
                          setNewDepot((previous) => ({ ...previous, telephone: event.target.value }))
                        }
                        className="input bg-white"
                        placeholder="Téléphone"
                      />
                      <input
                        value={newDepot.adresse}
                        onChange={(event) =>
                          setNewDepot((previous) => ({ ...previous, adresse: event.target.value }))
                        }
                        className="input bg-white"
                        placeholder="Adresse"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowNewDepot(false);
                          setNewDepot({ nom: "", adresse: "", telephone: "", responsable: "" });
                        }}
                        className="btn-secondary"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        onClick={handleCreateDepot}
                        disabled={creatingReferentiel}
                        className="btn-primary"
                      >
                        Ajouter dépôt
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4">
              <label className="label">
                Description
              </label>

              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                className="input"
                rows={3}
                placeholder="Description optionnelle"
              />
            </div>
          </section>

          {/* Tarification */}
          <section className="card p-6">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
              Tarification
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="label">
                  Prix d'achat
                  <span className="ml-1 text-danger-500">
                    *
                  </span>
                </label>

                <input
                  name="prix_achat"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.prix_achat}
                  onChange={handleChange}
                  className={cn(
                    "input",
                    errors.prix_achat &&
                    "input-error"
                  )}
                />

                {errors.prix_achat && (
                  <p className="mt-1 text-xs text-danger-500">
                    {errors.prix_achat}
                  </p>
                )}
              </div>

              <div>
                <label className="label">
                  Prix de vente
                  <span className="ml-1 text-danger-500">
                    *
                  </span>
                </label>

                <input
                  name="prix_vente"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.prix_vente}
                  onChange={handleChange}
                  className={cn(
                    "input",
                    errors.prix_vente &&
                    "input-error"
                  )}
                />

                {errors.prix_vente && (
                  <p className="mt-1 text-xs text-danger-500">
                    {errors.prix_vente}
                  </p>
                )}
              </div>

              <div>
                <label className="label">
                  Prix de gros
                </label>

                <input
                  name="prix_gros"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.prix_gros}
                  onChange={handleChange}
                  className={cn(
                    "input",
                    errors.prix_gros &&
                    "input-error"
                  )}
                />
              </div>

              <div>
                <label className="label">
                  TVA (%)
                </label>

                <select
                  name="tva"
                  value={form.tva}
                  onChange={handleChange}
                  className={cn(
                    "input",
                    errors.tva && "input-error"
                  )}
                >
                  <option value="0">0 %</option>
                  <option value="7">7 %</option>
                  <option value="10">10 %</option>
                  <option value="14">14 %</option>
                  <option value="20">20 %</option>
                </select>
              </div>

              <div>
                <label className="label">
                  Prix TTC calculé
                </label>

                <div className="flex h-[42px] items-center rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm font-semibold">
                  {formatPrice(
                    calculations.prixTtc
                  )}{" "}
                  DH
                </div>
              </div>
            </div>


            <div className="mt-5 border-t border-gray-100 pt-4">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700">
                <input
                  type="checkbox"
                  name="promotion_active"
                  checked={
                    form.promotion_active
                  }
                  onChange={handleChange}
                />

                Activer une promotion
              </label>

              {form.promotion_active && (
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="label">
                      Nom de la promotion
                    </label>

                    <input
                      name="promotion_nom"
                      value={
                        form.promotion_nom
                      }
                      onChange={handleChange}
                      className={cn(
                        "input",
                        errors.promotion_nom &&
                        "input-error"
                      )}
                      placeholder="Promotion spéciale"
                    />

                    {errors.promotion_nom && (
                      <p className="mt-1 text-xs text-danger-500">
                        {
                          errors.promotion_nom
                        }
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="label">
                      Prix promotionnel
                    </label>

                    <input
                      name="prix_promo"
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.prix_promo}
                      onChange={handlePromotionChange}
                      className={cn(
                        "input",
                        errors.prix_promo &&
                        "input-error"
                      )}
                    />

                    {errors.prix_promo && (
                      <p className="mt-1 text-xs text-danger-500">
                        {errors.prix_promo}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="label">
                      Pourcentage
                    </label>

                    <input
                      name="pourcentage_promo"
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={
                        form.pourcentage_promo
                      }
                      onChange={handlePromotionChange}
                      className={cn(
                        "input",
                        errors.pourcentage_promo &&
                        "input-error"
                      )}
                    />

                    {errors.pourcentage_promo && (
                      <p className="mt-1 text-xs text-danger-500">
                        {
                          errors.pourcentage_promo
                        }
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="label">
                      Date de début
                    </label>

                    <input
                      name="date_debut_promo"
                      type="date"
                      value={
                        form.date_debut_promo
                      }
                      onChange={handleChange}
                      className="input"
                    />
                  </div>

                  <div>
                    <label className="label">
                      Date de fin
                    </label>

                    <input
                      name="date_fin_promo"
                      type="date"
                      value={
                        form.date_fin_promo
                      }
                      onChange={handleChange}
                      className={cn(
                        "input",
                        errors.date_fin_promo &&
                        "input-error"
                      )}
                    />

                    {errors.date_fin_promo && (
                      <p className="mt-1 text-xs text-danger-500">
                        {
                          errors.date_fin_promo
                        }
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

          </section>

          {/* Stock */}
          <section className="card p-6">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
              Stock
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="label">
                  Quantité
                </label>

                <input
                  name="quantite"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.quantite}
                  onChange={handleChange}
                  className={cn(
                    "input",
                    errors.quantite &&
                    "input-error"
                  )}
                />

                {errors.quantite && (
                  <p className="mt-1 text-xs text-danger-500">
                    {errors.quantite}
                  </p>
                )}
              </div>

              <div>
                <label className="label">
                  Seuil minimum
                </label>

                <input
                  name="seuil_min"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.seuil_min}
                  onChange={handleChange}
                  className={cn(
                    "input",
                    errors.seuil_min &&
                    "input-error"
                  )}
                />

                {errors.seuil_min && (
                  <p className="mt-1 text-xs text-danger-500">
                    {errors.seuil_min}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Fournisseur */}
          {!isEdit && (
            <section className="card p-6">
              <h2 className="mb-4 text-lg font-semibold text-gray-900">
                Fournisseur
              </h2>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="label">
                    Fournisseur principal
                  </label>

                  <div className="flex gap-2">
                    <select
                      name="fournisseur_id"
                      value={
                        form.fournisseur_id
                      }
                      onChange={handleChange}
                      disabled={referentielLoading}
                      className="input"
                    >
                      <option value="">
                        Aucun fournisseur
                      </option>

                      {fournisseurs.map(
                        (fournisseur) => (
                          <option
                            key={fournisseur.id}
                            value={fournisseur.id}
                          >
                            {fournisseur.nom}
                          </option>
                        )
                      )}
                    </select>

                    <button
                      type="button"
                      onClick={() => setShowNewFournisseur((value) => !value)}
                      className="btn-secondary shrink-0"
                    >
                      {showNewFournisseur ? <X size={16} /> : <Plus size={16} />}
                      Nouveau
                    </button>
                  </div>

                  {showNewFournisseur && (
                    <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div className="md:col-span-2">
                          <label className="label">Nom fournisseur *</label>
                          <input
                            value={newFournisseur.nom}
                            onChange={(event) => setNewFournisseur((previous) => ({ ...previous, nom: event.target.value }))}
                            className="input"
                            placeholder="Ex: Fournisseur ABC"
                          />
                        </div>

                        <div>
                          <label className="label">Type</label>
                          <select
                            value={newFournisseur.type}
                            onChange={(event) => setNewFournisseur((previous) => ({ ...previous, type: event.target.value }))}
                            className="input"
                          >
                            <option value="ENTREPRISE">Entreprise</option>
                            <option value="PARTICULIER">Particulier</option>
                          </select>
                        </div>

                        <div>
                          <label className="label">Téléphone</label>
                          <input
                            value={newFournisseur.telephone}
                            onChange={(event) => setNewFournisseur((previous) => ({ ...previous, telephone: event.target.value }))}
                            className="input"
                          />
                        </div>

                        <div>
                          <label className="label">Email</label>
                          <input
                            type="email"
                            value={newFournisseur.email}
                            onChange={(event) => setNewFournisseur((previous) => ({ ...previous, email: event.target.value }))}
                            className="input"
                          />
                        </div>

                        <div>
                          <label className="label">Délai livraison</label>
                          <input
                            type="number"
                            min="0"
                            value={newFournisseur.delai_livraison}
                            onChange={(event) => setNewFournisseur((previous) => ({ ...previous, delai_livraison: event.target.value }))}
                            className="input"
                            placeholder="Nombre de jours"
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowNewFournisseur(false);
                            setNewFournisseur(createEmptyFournisseur());
                          }}
                          className="btn-secondary"
                          disabled={creatingReferentiel}
                        >
                          Annuler
                        </button>
                        <button
                          type="button"
                          onClick={handleCreateFournisseur}
                          className="btn-primary"
                          disabled={creatingReferentiel}
                        >
                          {creatingReferentiel ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                          Ajouter fournisseur
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="label">
                    Référence fournisseur
                  </label>

                  <div className="flex gap-2">
                    <input
                      name="reference_fournisseur"
                      value={
                        form.reference_fournisseur
                      }
                      onChange={handleChange}
                      className="input"
                      placeholder="Référence chez le fournisseur"
                    />

                    <button
                      type="button"
                      onClick={generateSupplierReference}
                      className="btn-secondary"
                      title="Générer une référence fournisseur"
                    >
                      <RefreshCw size={16} />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="label">
                    Prix d'achat fournisseur
                  </label>

                  <input
                    name="prix_achat_fournisseur"
                    type="number"
                    step="0.01"
                    min="0"
                    value={
                      form.prix_achat_fournisseur
                    }
                    onChange={handleChange}
                    className="input"
                  />
                </div>

                <div>
                  <label className="label">
                    Délai de livraison
                  </label>

                  <input
                    name="delai_livraison"
                    type="number"
                    min="0"
                    value={
                      form.delai_livraison
                    }
                    onChange={handleChange}
                    className="input"
                    placeholder="Nombre de jours"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Identification */}
          <section className="card p-6">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
              Identification
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="label">
                  Code-barres
                </label>

                <div className="flex gap-2">
                  <input
                    name="code_barre"
                    value={form.code_barre}
                    onChange={handleChange}
                    className="input font-mono"
                    placeholder="Scannez ou générez un code-barres"
                    autoComplete="off"
                  />

                  <button
                    type="button"
                    onClick={generateCodeBarre}
                    className="btn-secondary"
                    title="Générer un code-barres"
                  >
                    <Barcode size={16} />
                  </button>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="label">
                  Images produit
                </label>

                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={selectImageFromPc}
                    disabled={importingImage}
                    className="btn-secondary w-fit"
                  >
                    {importingImage ? (
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />
                    ) : (
                      <ImageIcon size={16} />
                    )}
                    Importer des images
                  </button>

                  {form.images.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                      {form.images.map((image, index) => {
                        const imagePath = image.image_path;
                        const src = convertFileSrc(imagePath);

                        return (
                          <div
                            key={`${imagePath}-${index}`}
                            className={cn(
                              "relative overflow-hidden rounded-xl border bg-gray-50",
                              image.is_principal
                                ? "border-primary-500 ring-2 ring-primary-100"
                                : "border-gray-200"
                            )}
                          >
                            <img
                              src={src}
                              alt={`Image ${index + 1}`}
                              className="h-28 w-full object-cover"
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                              }}
                            />

                            <div className="flex items-center justify-between gap-2 border-t border-gray-200 bg-white p-2">
                              <button
                                type="button"
                                onClick={() => setPrincipalImage(imagePath)}
                                className={cn(
                                  "text-xs font-medium",
                                  image.is_principal
                                    ? "text-primary-600"
                                    : "text-gray-500 hover:text-primary-600"
                                )}
                              >
                                {image.is_principal ? "Principale" : "Définir"}
                              </button>

                              <button
                                type="button"
                                onClick={() => removeImage(imagePath)}
                                className="rounded-md p-1 text-danger-500 hover:bg-danger-50"
                                title="Retirer l'image"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
                      Aucune image importée.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          <div className="flex items-center justify-end gap-3 pb-6">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="btn-secondary"
              disabled={saving}
            >
              Annuler
            </button>

            <button
              type="submit"
              className="btn-primary"
              disabled={saving}
            >
              {saving ? (
                <>
                  <Loader2
                    size={16}
                    className="animate-spin"
                  />
                  Enregistrement...
                </>
              ) : (
                <>
                  <Save size={16} />
                  {isEdit
                    ? "Enregistrer les modifications"
                    : "Créer le produit"}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Aperçu */}
        <aside className="space-y-6">
          <div className="card sticky top-6 p-5">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
              Aperçu
            </h2>

            <div className="mb-4 flex h-40 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
              {imageSrc ? (
                <img
                  src={imageSrc}
                  alt={form.nom}
                  className="h-full w-full object-cover"
                  onError={(event) => {
                    event.currentTarget.style.display =
                      "none";
                  }}
                />
              ) : (
                <ImageIcon
                  size={40}
                  className="text-gray-300"
                />
              )}
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <p className="text-gray-500">
                  Nom
                </p>

                <p className="font-semibold text-gray-900">
                  {form.nom || "—"}
                </p>
              </div>

              <div>
                <p className="text-gray-500">
                  Référence
                </p>

                <p className="font-mono text-gray-900">
                  {form.reference || "—"}
                </p>
              </div>

              <div>
                <p className="text-gray-500">
                  Catégorie
                </p>

                <p className="font-medium text-gray-900">
                  {selectedCategorie?.nom || "—"}
                </p>
              </div>

              <div>
                <p className="text-gray-500">
                  Marque
                </p>

                <p className="font-medium text-gray-900">
                  {selectedMarque?.nom || "—"}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-gray-500">
                    Prix HT
                  </p>

                  <p className="font-semibold text-gray-900">
                    {formatPrice(
                      calculations.prixVenteApplique
                    )}{" "}
                    DH
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">
                    Prix TTC
                  </p>

                  <p className="font-semibold text-primary-600">
                    {formatPrice(
                      calculations.prixTtc
                    )}{" "}
                    DH
                  </p>
                </div>
              </div>

              <div>
                <p className="text-gray-500">
                  Marge
                </p>

                <p className="font-semibold text-success-600">
                  {formatPrice(
                    calculations.marge
                  )}{" "}
                  DH /{" "}
                  {calculations.margePercent.toFixed(
                    1
                  )}
                  %
                </p>
              </div>

              <div>
                <p className="text-gray-500">
                  Stock
                </p>

                <div className="flex items-center justify-between">
                  <p className="font-semibold text-gray-900">
                    {form.quantite || 0}{" "}
                    {selectedUnite?.abreviation ||
                      selectedUnite?.nom ||
                      ""}
                  </p>

                  <span
                    className={cn(
                      "badge",
                      stockStatus.className
                    )}
                  >
                    {stockStatus.label}
                  </span>
                </div>
              </div>

              <div>
                <p className="text-gray-500">
                  Fournisseur
                </p>

                <p className="font-medium text-gray-900">
                  {selectedFournisseur?.nom ||
                    "—"}
                </p>
              </div>

              <div>
                <p className="text-gray-500">
                  Code-barres
                </p>

                <p className="font-mono text-gray-900">
                  {form.code_barre || "—"}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2 border-t border-gray-100 pt-4 text-xs text-gray-500">
              <Package size={14} />
              Produit local SQLite
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
