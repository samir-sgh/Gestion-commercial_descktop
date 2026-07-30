use std::fs;

use rusqlite::params;
use serde::Deserialize;
use tauri::State;

use crate::{
    app::state::AppPaths, db::connection::open_connection, models::ApiResponse, utils::now,
};

#[derive(Debug, Deserialize)]
pub struct RestoreBackupRequest {
    pub filename: String,
}

#[tauri::command]
pub fn get_action_logs(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "
        SELECT l.id, l.user_id, COALESCE(u.nom || ' ' || u.prenom, 'Système'), l.module, l.action,
               l.entity_id, l.entity_name, l.status, l.message, l.created_at
        FROM logs l
        LEFT JOIN users u ON u.id = l.user_id
        ORDER BY l.created_at DESC, l.id DESC
        LIMIT 500
        ",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(serde_json::json!({
                "id": row.get::<_, i32>(0)?,
                "user_id": row.get::<_, Option<i32>>(1)?,
                "user_nom": row.get::<_, String>(2)?,
                "module": row.get::<_, String>(3)?,
                "action": row.get::<_, String>(4)?,
                "entity_id": row.get::<_, Option<i32>>(5)?,
                "entity_name": row.get::<_, Option<String>>(6)?,
                "status": row.get::<_, String>(7)?,
                "message": row.get::<_, Option<String>>(8)?,
                "created_at": row.get::<_, Option<String>>(9)?,
            }))
        })
        .map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: collect(rows)?,
    })
}

#[tauri::command]
pub fn get_audit_history(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "
        SELECT a.id, a.user_id, COALESCE(u.nom || ' ' || u.prenom, 'Système'), a.module,
               a.entity_id, a.field_name, a.old_value, a.new_value, a.created_at
        FROM audit_logs a
        LEFT JOIN users u ON u.id = a.user_id
        ORDER BY a.created_at DESC, a.id DESC
        LIMIT 500
        ",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(serde_json::json!({
                "id": row.get::<_, i32>(0)?,
                "user_id": row.get::<_, Option<i32>>(1)?,
                "user_nom": row.get::<_, String>(2)?,
                "module": row.get::<_, String>(3)?,
                "entity_id": row.get::<_, Option<i32>>(4)?,
                "field_name": row.get::<_, Option<String>>(5)?,
                "old_value": row.get::<_, Option<String>>(6)?,
                "new_value": row.get::<_, Option<String>>(7)?,
                "created_at": row.get::<_, Option<String>>(8)?,
            }))
        })
        .map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: collect(rows)?,
    })
}

#[tauri::command]
pub fn get_security_password_status(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let hashed_users: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM users WHERE password LIKE 'sha256$%' AND deleted_at IS NULL",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);
    let plain_users: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM users WHERE password NOT LIKE 'sha256$%' AND deleted_at IS NULL",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);
    let admin_hashed: i64 = conn.query_row("SELECT COUNT(*) FROM parametres WHERE cle = 'admin_password' AND valeur LIKE 'sha256$%'", [], |row| row.get(0)).unwrap_or(0);
    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "hashed_users": hashed_users,
            "plain_users": plain_users,
            "admin_password_hashed": admin_hashed == 1,
            "message": "Les anciens mots de passe sont hashés automatiquement à la prochaine connexion ou modification."
        }),
    })
}

#[tauri::command]
pub fn restore_backup(
    paths: State<'_, AppPaths>,
    data: RestoreBackupRequest,
) -> Result<ApiResponse<bool>, String> {
    let filename = data.filename.trim();
    if filename.is_empty()
        || filename.contains("..")
        || filename.contains('/')
        || filename.contains('\\')
        || !filename.ends_with(".db")
    {
        return Err("Nom de sauvegarde invalide".to_string());
    }

    let source = paths.backups_dir.join(filename);
    if !source.exists() {
        return Err("Sauvegarde introuvable".to_string());
    }

    fs::create_dir_all(&paths.backups_dir).map_err(|e| e.to_string())?;
    let before_restore = paths.backups_dir.join(format!(
        "before_restore_{}.db",
        now().replace([':', ' ', '-'], "").replace('T', "_")
    ));
    fs::copy(&paths.db_path, before_restore).map_err(|e| e.to_string())?;
    fs::copy(source, &paths.db_path).map_err(|e| e.to_string())?;

    if let Ok(conn) = open_connection(&paths.db_path) {
        let _ = conn.execute(
            "INSERT INTO logs (uuid, module, action, status, message, created_at) VALUES (lower(hex(randomblob(16))), 'SECURITY', 'RESTORE_BACKUP', 'SUCCESS', ?1, ?2)",
            params![filename, now()],
        );
    }

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

fn collect<T>(rows: rusqlite::MappedRows<'_, T>) -> Result<Vec<serde_json::Value>, String>
where
    T: FnMut(&rusqlite::Row<'_>) -> rusqlite::Result<serde_json::Value>,
{
    let mut data = Vec::new();
    for row in rows {
        data.push(row.map_err(|e| e.to_string())?);
    }
    Ok(data)
}
