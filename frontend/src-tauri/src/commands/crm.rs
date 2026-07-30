use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::ApiResponse,
    repositories::crm_repository::{
        CloseRelanceRequest, CreateEcheanceRequest, CreateOpportuniteRequest, CreateRelanceRequest,
        CrmRepository, UpdateOpportuniteStatutRequest,
    },
};

#[tauri::command]
pub fn get_crm_relances(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: CrmRepository::new(&conn).list_relances()?,
    })
}

#[tauri::command]
pub fn create_crm_relance(
    paths: State<'_, AppPaths>,
    data: CreateRelanceRequest,
) -> Result<ApiResponse<i32>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: CrmRepository::new(&conn).create_relance(&data)?,
    })
}

#[tauri::command]
pub fn close_crm_relance(
    paths: State<'_, AppPaths>,
    data: CloseRelanceRequest,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    CrmRepository::new(&conn).close_relance(&data)?;
    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn get_crm_echeances(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: CrmRepository::new(&conn).list_echeances()?,
    })
}

#[tauri::command]
pub fn create_crm_echeance(
    paths: State<'_, AppPaths>,
    data: CreateEcheanceRequest,
) -> Result<ApiResponse<i32>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: CrmRepository::new(&conn).create_echeance(&data)?,
    })
}

#[tauri::command]
pub fn get_crm_opportunites(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: CrmRepository::new(&conn).list_opportunites()?,
    })
}

#[tauri::command]
pub fn create_crm_opportunite(
    paths: State<'_, AppPaths>,
    data: CreateOpportuniteRequest,
) -> Result<ApiResponse<i32>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: CrmRepository::new(&conn).create_opportunite(&data)?,
    })
}

#[tauri::command]
pub fn update_crm_opportunite_statut(
    paths: State<'_, AppPaths>,
    data: UpdateOpportuniteStatutRequest,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    CrmRepository::new(&conn).update_opportunite_statut(&data)?;
    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn get_crm_client_history(
    paths: State<'_, AppPaths>,
    client_id: i32,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: CrmRepository::new(&conn).client_history(client_id)?,
    })
}
