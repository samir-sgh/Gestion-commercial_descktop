use rusqlite::params;
use serde::Deserialize;
use std::collections::HashMap;
use tauri::State;

use crate::{app::state::AppPaths, db::connection::open_connection, models::ApiResponse};

#[derive(Debug, Deserialize)]
pub struct UpdateRolePermissionsRequest {
    pub role: String,
    pub permissions: Vec<String>,
}

#[tauri::command]
pub fn get_permissions_matrix(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<HashMap<String, Vec<String>>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT role, permission FROM role_permissions ORDER BY role, permission")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })
        .map_err(|e| e.to_string())?;
    let mut matrix: HashMap<String, Vec<String>> = HashMap::new();

    for row in rows {
        let (role, permission) = row.map_err(|e| e.to_string())?;
        matrix.entry(role).or_default().push(permission);
    }

    Ok(ApiResponse {
        success: true,
        data: matrix,
    })
}

#[tauri::command]
pub fn get_role_permissions(
    paths: State<'_, AppPaths>,
    role: String,
) -> Result<ApiResponse<Vec<String>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT permission FROM role_permissions WHERE role = ?1 ORDER BY permission")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![role], |row| row.get::<_, String>(0))
        .map_err(|e| e.to_string())?;
    let mut permissions = Vec::new();

    for row in rows {
        permissions.push(row.map_err(|e| e.to_string())?);
    }

    Ok(ApiResponse {
        success: true,
        data: permissions,
    })
}

#[tauri::command]
pub fn update_role_permissions(
    paths: State<'_, AppPaths>,
    data: UpdateRolePermissionsRequest,
) -> Result<ApiResponse<Vec<String>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let role = data.role.trim().to_string();

    if role.is_empty() {
        return Err("Rôle invalide".to_string());
    }

    conn.execute(
        "DELETE FROM role_permissions WHERE role = ?1",
        params![role],
    )
    .map_err(|e| e.to_string())?;

    for permission in &data.permissions {
        conn.execute(
            "INSERT OR IGNORE INTO role_permissions (role, permission) VALUES (?1, ?2)",
            params![role, permission.trim()],
        )
        .map_err(|e| e.to_string())?;
    }

    Ok(ApiResponse {
        success: true,
        data: data.permissions,
    })
}
