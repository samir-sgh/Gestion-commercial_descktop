use crate::app::errors::AppResult;
use crate::models::{CreateClientRequest, UpdateClientRequest};

pub fn validate_create(request: &CreateClientRequest) -> AppResult<()> {
    if request.nom.trim().is_empty() {
        return Err("Le nom est obligatoire".into());
    }

    Ok(())
}

pub fn validate_update(request: &UpdateClientRequest) -> AppResult<()> {
    if request.id <= 0 {
        return Err("Client invalide".into());
    }

    validate_create(&CreateClientRequest {
        nom: request.nom.clone(),
        prenom: request.prenom.clone(),
        email: request.email.clone(),
        telephone: request.telephone.clone(),
        adresse: request.adresse.clone(),
        ville: request.ville.clone(),
        ice: request.ice.clone(),
        r#type: request.r#type.clone(),
    })
}