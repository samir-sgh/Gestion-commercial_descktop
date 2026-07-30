use crate::utils::{generate_uuid, now};
use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::{ApiResponse, User},
    services::{log_service::LogService, password_service::PasswordService},
};
use rusqlite::{params, OptionalExtension};
use tauri::State;

#[tauri::command]
pub async fn login(
    paths: State<'_, AppPaths>,
    email: String,
    password: String,
) -> Result<User, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let user = conn
        .query_row(
            "SELECT id, uuid, nom, prenom, email, role, actif, created_at, password
             FROM users
             WHERE LOWER(email) = LOWER(?1)
               AND actif = 1
               AND deleted_at IS NULL",
            params![email.trim()],
            |row| {
                Ok((
                    User {
                        id: row.get(0)?,
                        uuid: row.get(1)?,
                        nom: row.get(2)?,
                        prenom: row.get(3)?,
                        email: row.get(4)?,
                        role: row.get(5)?,
                        actif: row.get::<_, i32>(6)? == 1,
                        created_at: row.get(7)?,
                    },
                    row.get::<_, String>(8)?,
                ))
            },
        )
        .optional()
        .map_err(|e| e.to_string())?;

    if let Some((user, stored_password)) = user {
        if !PasswordService::verify(&password, &stored_password) {
            let _ = LogService::write(
                &conn,
                None,
                "AUTH",
                "LOGIN",
                None,
                Some(email.trim()),
                "FAILED",
                Some("Email ou mot de passe incorrect"),
            );
            return Err("Email ou mot de passe incorrect".into());
        }

        if PasswordService::needs_migration(&stored_password) {
            let _ = conn.execute(
                "UPDATE users SET password = ?1 WHERE id = ?2",
                params![PasswordService::hash(&password), user.id],
            );
        }

        let _ = LogService::audit(
            &conn,
            Some(user.id),
            "AUTH",
            "LOGIN",
            Some(user.id),
            Some("Connexion utilisateur"),
        );
        return Ok(user);
    }

    let saved_password: Option<String> = conn
        .query_row(
            "SELECT valeur FROM parametres WHERE cle = 'admin_password'",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;

    let admin_password = saved_password.unwrap_or_else(|| "admin123".to_string());

    if email == "admin@gc.com" && PasswordService::verify(&password, &admin_password) {
        if PasswordService::needs_migration(&admin_password) {
            let _ = conn.execute(
                "INSERT INTO parametres (cle, valeur) VALUES ('admin_password', ?1)
                 ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur",
                params![PasswordService::hash(&password)],
            );
        }
        let user = User {
            id: 1,
            uuid: generate_uuid(),
            nom: "Admin".into(),
            prenom: "System".into(),
            email,
            role: "ADMIN".into(),
            actif: true,
            created_at: Some(now()),
        };
        let _ = LogService::audit(
            &conn,
            Some(user.id),
            "AUTH",
            "LOGIN",
            Some(user.id),
            Some("Connexion administrateur"),
        );
        Ok(user)
    } else {
        let _ = LogService::write(
            &conn,
            None,
            "AUTH",
            "LOGIN",
            None,
            Some(email.trim()),
            "FAILED",
            Some("Email ou mot de passe incorrect"),
        );
        Err("Email ou mot de passe incorrect".into())
    }
}

#[tauri::command]
pub async fn logout(paths: State<'_, AppPaths>) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let _ = LogService::audit(
        &conn,
        None,
        "AUTH",
        "LOGOUT",
        None,
        Some("Déconnexion utilisateur"),
    );
    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub async fn get_current_user() -> Result<ApiResponse<User>, String> {
    Ok(ApiResponse {
        success: true,
        data: User {
            id: 1,
            uuid: generate_uuid(),
            nom: "Admin".into(),
            prenom: "System".into(),
            email: "admin@gc.com".into(),
            role: "ADMIN".into(),
            actif: true,
            created_at: Some(now()),
        },
    })
}

#[tauri::command]
pub async fn change_password(
    paths: State<'_, AppPaths>,
    current_password: String,
    new_password: String,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let saved_password: Option<String> = conn
        .query_row(
            "SELECT valeur FROM parametres WHERE cle = 'admin_password'",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;

    let admin_password = saved_password.unwrap_or_else(|| "admin123".to_string());

    if !PasswordService::verify(&current_password, &admin_password) {
        return Err("Mot de passe actuel incorrect".to_string());
    }

    if new_password.trim().len() < 6 {
        return Err("Le nouveau mot de passe doit contenir au moins 6 caractères".to_string());
    }

    conn.execute(
        "INSERT INTO parametres (cle, valeur) VALUES ('admin_password', ?1)
         ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur",
        params![PasswordService::hash(&new_password)],
    )
    .map_err(|e| e.to_string())?;
    let _ = LogService::audit(
        &conn,
        Some(1),
        "SETTINGS",
        "CHANGE_PASSWORD",
        Some(1),
        Some("Mot de passe administrateur modifié"),
    );

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub async fn update_profile(
    paths: State<'_, AppPaths>,
    profile_data: serde_json::Value,
) -> Result<ApiResponse<User>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let id = profile_data
        .get("id")
        .and_then(|value| value.as_i64())
        .unwrap_or(1) as i32;
    let nom = profile_data
        .get("nom")
        .and_then(|value| value.as_str())
        .unwrap_or("Admin")
        .trim();
    let prenom = profile_data
        .get("prenom")
        .and_then(|value| value.as_str())
        .unwrap_or("System")
        .trim();
    let email = profile_data
        .get("email")
        .and_then(|value| value.as_str())
        .unwrap_or("admin@gc.com")
        .trim();

    if nom.is_empty() || prenom.is_empty() || !email.contains('@') {
        return Err("Informations du profil invalides".to_string());
    }

    let duplicate: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM users WHERE LOWER(email) = LOWER(?1) AND id != ?2 AND deleted_at IS NULL",
            params![email, id],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    if duplicate > 0 {
        return Err("Un autre utilisateur utilise déjà cet email".to_string());
    }

    let affected = conn
        .execute(
            "UPDATE users SET nom = ?1, prenom = ?2, email = ?3 WHERE id = ?4 AND deleted_at IS NULL",
            params![nom, prenom, email, id],
        )
        .map_err(|e| e.to_string())?;

    if affected == 0 {
        conn.execute(
            "INSERT INTO users (id, uuid, nom, prenom, email, password, role, actif, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, '', 'ADMIN', 1, ?6)
             ON CONFLICT(id) DO UPDATE SET nom = excluded.nom, prenom = excluded.prenom, email = excluded.email",
            params![id, generate_uuid(), nom, prenom, email, now()],
        )
        .map_err(|e| e.to_string())?;
    }

    let user = conn
        .query_row(
            "SELECT id, uuid, nom, prenom, email, role, actif, created_at
             FROM users
             WHERE id = ?1 AND deleted_at IS NULL",
            params![id],
            |row| {
                Ok(User {
                    id: row.get(0)?,
                    uuid: row.get(1)?,
                    nom: row.get(2)?,
                    prenom: row.get(3)?,
                    email: row.get(4)?,
                    role: row.get(5)?,
                    actif: row.get::<_, i32>(6)? == 1,
                    created_at: row.get(7)?,
                })
            },
        )
        .map_err(|e| e.to_string())?;
    let _ = LogService::audit(
        &conn,
        Some(user.id),
        "USERS",
        "UPDATE_PROFILE",
        Some(user.id),
        Some("Profil utilisateur modifié"),
    );

    Ok(ApiResponse {
        success: true,
        data: user,
    })
}
