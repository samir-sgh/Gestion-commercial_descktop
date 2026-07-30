use crate::app::errors::AppResult;
use crate::models::CreateDevisRequest;

pub fn validate_create(request: &CreateDevisRequest) -> AppResult<()> {
    if request.client_id <= 0 {
        return Err("Client invalide".into());
    }

    if request.lignes.is_empty() {
        return Err("Le devis doit contenir au moins une ligne".into());
    }

    Ok(())
}