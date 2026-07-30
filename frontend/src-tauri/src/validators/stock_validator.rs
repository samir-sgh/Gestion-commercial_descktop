use crate::app::errors::AppResult;
use crate::models::CreateStockMouvementRequest;

pub fn validate_create(request: &CreateStockMouvementRequest) -> AppResult<()> {
    if request.quantite <= 0.0 {
        return Err("La quantité doit être supérieure à zéro".into());
    }

    Ok(())
}