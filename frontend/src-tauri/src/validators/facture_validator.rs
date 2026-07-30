use crate::app::errors::AppResult;
use crate::models::{AddPaiementRequest, CreateFactureRequest};

pub fn validate_create(request: &CreateFactureRequest) -> AppResult<()> {
    if request.client_id <= 0 {
        return Err("Client invalide".into());
    }

    if request.lignes.is_empty() {
        return Err("La facture doit contenir au moins une ligne".into());
    }

    Ok(())
}

pub fn validate_paiement(request: &AddPaiementRequest) -> AppResult<()> {
    if request.montant <= 0.0 {
        return Err("Le montant est invalide".into());
    }

    Ok(())
}