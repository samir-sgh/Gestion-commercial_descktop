use rusqlite::{params, OptionalExtension};
use serde::Deserialize;
use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::{ApiResponse, User},
    services::{log_service::LogService, password_service::PasswordService},
    utils::{generate_uuid, now},
};

#[derive(Debug, Deserialize)]
pub struct UserPayload {
    pub nom: String,
    pub prenom: String,
    pub email: String,
    pub password: Option<String>,
    pub role: String,
    pub actif: Option<bool>,
}

fn map_user(row: &rusqlite::Row<'_>) -> rusqlite::Result<User> {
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
}

fn validate_user_payload(data: &UserPayload, is_create: bool) -> Result<(), String> {
    if data.nom.trim().is_empty() {
        return Err("Le nom est obligatoire".to_string());
    }

    if data.prenom.trim().is_empty() {
        return Err("Le prénom est obligatoire".to_string());
    }

    if !data.email.contains('@') {
        return Err("Email invalide".to_string());
    }

    if is_create && data.password.as_deref().unwrap_or("").len() < 6 {
        return Err("Le mot de passe doit contenir au moins 6 caractères".to_string());
    }

    Ok(())
}

#[tauri::command]
pub fn get_users(
    paths: State<'_, AppPaths>,
    _params: Option<serde_json::Value>,
) -> Result<ApiResponse<Vec<User>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, uuid, nom, prenom, email, role, actif, created_at
             FROM users
             WHERE deleted_at IS NULL
             ORDER BY nom ASC, prenom ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt.query_map([], map_user).map_err(|e| e.to_string())?;
    let mut users = Vec::new();

    for row in rows {
        users.push(row.map_err(|e| e.to_string())?);
    }

    Ok(ApiResponse {
        success: true,
        data: users,
    })
}

#[tauri::command]
pub fn get_user_by_id(paths: State<'_, AppPaths>, id: i32) -> Result<ApiResponse<User>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let user = conn
        .query_row(
            "SELECT id, uuid, nom, prenom, email, role, actif, created_at
             FROM users
             WHERE id = ?1 AND deleted_at IS NULL",
            params![id],
            map_user,
        )
        .optional()
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Utilisateur introuvable".to_string())?;

    Ok(ApiResponse {
        success: true,
        data: user,
    })
}

#[tauri::command]
pub fn create_user(
    paths: State<'_, AppPaths>,
    user_data: UserPayload,
) -> Result<ApiResponse<User>, String> {
    validate_user_payload(&user_data, true)?;
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;

    let exists: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM users WHERE LOWER(email) = LOWER(?1) AND deleted_at IS NULL",
            params![user_data.email.trim()],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    if exists > 0 {
        return Err("Un utilisateur avec cet email existe déjà".to_string());
    }

    conn.execute(
        "INSERT INTO users (uuid, nom, prenom, email, password, role, actif, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            generate_uuid(),
            user_data.nom.trim(),
            user_data.prenom.trim(),
            user_data.email.trim(),
            PasswordService::hash(user_data.password.as_deref().unwrap_or("")),
            user_data.role.trim(),
            if user_data.actif.unwrap_or(true) {
                1
            } else {
                0
            },
            now(),
        ],
    )
    .map_err(|e| e.to_string())?;

    let id = conn.last_insert_rowid() as i32;
    let _ = LogService::audit(
        &conn,
        None,
        "USERS",
        "CREATE",
        Some(id),
        Some(user_data.email.trim()),
    );
    get_user_by_id(paths, id)
}

#[tauri::command]
pub fn update_user(
    paths: State<'_, AppPaths>,
    id: i32,
    user_data: UserPayload,
) -> Result<ApiResponse<User>, String> {
    validate_user_payload(&user_data, false)?;
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;

    let duplicate: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM users WHERE LOWER(email) = LOWER(?1) AND id != ?2 AND deleted_at IS NULL",
            params![user_data.email.trim(), id],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    if duplicate > 0 {
        return Err("Un autre utilisateur utilise déjà cet email".to_string());
    }

    let affected = if user_data.password.as_deref().unwrap_or("").is_empty() {
        conn.execute(
            "UPDATE users
             SET nom = ?1, prenom = ?2, email = ?3, role = ?4, actif = ?5
             WHERE id = ?6 AND deleted_at IS NULL",
            params![
                user_data.nom.trim(),
                user_data.prenom.trim(),
                user_data.email.trim(),
                user_data.role.trim(),
                if user_data.actif.unwrap_or(true) {
                    1
                } else {
                    0
                },
                id,
            ],
        )
    } else {
        conn.execute(
            "UPDATE users
             SET nom = ?1, prenom = ?2, email = ?3, password = ?4, role = ?5, actif = ?6
             WHERE id = ?7 AND deleted_at IS NULL",
            params![
                user_data.nom.trim(),
                user_data.prenom.trim(),
                user_data.email.trim(),
                PasswordService::hash(user_data.password.as_deref().unwrap_or("")),
                user_data.role.trim(),
                if user_data.actif.unwrap_or(true) {
                    1
                } else {
                    0
                },
                id,
            ],
        )
    }
    .map_err(|e| e.to_string())?;

    if affected == 0 {
        return Err("Utilisateur introuvable".to_string());
    }

    let _ = LogService::audit(
        &conn,
        None,
        "USERS",
        "UPDATE",
        Some(id),
        Some(user_data.email.trim()),
    );

    get_user_by_id(paths, id)
}

#[tauri::command]
pub fn delete_user(paths: State<'_, AppPaths>, id: i32) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let affected = conn
        .execute(
            "UPDATE users SET actif = 0 WHERE id = ?1 AND deleted_at IS NULL",
            params![id],
        )
        .map_err(|e| e.to_string())?;

    if affected == 0 {
        return Err("Utilisateur introuvable".to_string());
    }

    let _ = LogService::audit(
        &conn,
        None,
        "USERS",
        "DISABLE",
        Some(id),
        Some("Utilisateur désactivé"),
    );

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}
