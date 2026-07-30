use crate::app::errors::AppResult;
use crate::models::{CreateFournisseurRequest, UpdateFournisseurRequest};

pub fn validate_create(request: &CreateFournisseurRequest) -> AppResult<()> {
    if request.nom.trim().is_empty() {
        return Err("Le nom est obligatoire".into());
    }

    Ok(())
}

pub fn validate_update(request: &UpdateFournisseurRequest) -> AppResult<()> {
    if request.id <= 0 {
        return Err("Fournisseur invalide".into());
    }

    validate_create(&CreateFournisseurRequest {
        nom: request.nom.clone(),
        email: request.email.clone(),
        telephone: request.telephone.clone(),
        adresse: request.adresse.clone(),
        ville: request.ville.clone(),
        r#type: request.r#type.clone(),
        ice: request.ice.clone(),
        rc: request.rc.clone(),
        delai_livraison: request.delai_livraison,
    })
}
