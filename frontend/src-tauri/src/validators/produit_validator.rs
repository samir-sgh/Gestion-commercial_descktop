use crate::app::errors::AppResult;
use crate::models::{CreateProduitRequest, UpdateProduitRequest};

pub fn validate_create(request: &CreateProduitRequest) -> AppResult<()> {
    if request.nom.trim().is_empty() {
        return Err("Le nom du produit est obligatoire".into());
    }

    if request.reference.trim().is_empty() {
        return Err("La référence est obligatoire".into());
    }

    if request.prix_achat < 0.0 {
        return Err("Le prix d'achat est invalide".into());
    }

    if request.prix_vente < 0.0 {
        return Err("Le prix de vente est invalide".into());
    }

    if request.prix_vente < request.prix_achat {
        return Err("Le prix de vente doit être supérieur au prix d'achat".into());
    }

    if request.quantite < 0.0 {
        return Err("La quantité est invalide".into());
    }

    if request.seuil_min < 0.0 {
        return Err("Le seuil minimum est invalide".into());
    }

    Ok(())
}

pub fn validate_update(request: &UpdateProduitRequest) -> AppResult<()> {
    if request.id <= 0 {
        return Err("Produit invalide".into());
    }

    validate_create(&CreateProduitRequest {
        nom: request.nom.clone(),
        reference: request.reference.clone(),
        description: request.description.clone(),
        categorie_id: request.categorie_id,
        marque_id: request.marque_id,
        unite_id: request.unite_id,
        depot_id: request.depot_id,
        tva: request.tva,
        prix_achat: request.prix_achat,
        prix_vente: request.prix_vente,
        prix_gros: request.prix_gros,
        prix_promo: request.prix_promo,
        date_debut_promo: request.date_debut_promo.clone(),
        date_fin_promo: request.date_fin_promo.clone(),
        quantite: request.quantite,
        seuil_min: request.seuil_min,
        code_barre: request.code_barre.clone(),
        image_path: request.image_path.clone(),
    })
}