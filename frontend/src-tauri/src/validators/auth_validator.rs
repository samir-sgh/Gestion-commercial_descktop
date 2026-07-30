use crate::app::errors::AppResult;
use crate::models::LoginRequest;

pub fn validate_login(request: &LoginRequest) -> AppResult<()> {
    if request.email.trim().is_empty() {
        return Err("L'email est obligatoire".into());
    }

    if request.password.trim().is_empty() {
        return Err("Le mot de passe est obligatoire".into());
    }

    Ok(())
}