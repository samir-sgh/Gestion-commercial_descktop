use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::ApiResponse,
    repositories::maintenance_repository::{
        CloseInterventionRequest, CreateEquipementRequest, CreateInterventionRequest,
        MaintenanceRepository,
    },
};

#[tauri::command]
pub fn get_maintenance_equipements(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = MaintenanceRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.list_equipements()?,
    })
}

#[tauri::command]
pub fn create_maintenance_equipement(
    paths: State<'_, AppPaths>,
    data: CreateEquipementRequest,
) -> Result<ApiResponse<i32>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = MaintenanceRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.create_equipement(&data)?,
    })
}

#[tauri::command]
pub fn get_maintenance_interventions(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = MaintenanceRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.list_interventions()?,
    })
}

#[tauri::command]
pub fn get_maintenance_intervention(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = MaintenanceRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.get_intervention(id)?,
    })
}

#[tauri::command]
pub fn create_maintenance_intervention(
    paths: State<'_, AppPaths>,
    data: CreateInterventionRequest,
) -> Result<ApiResponse<i32>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = MaintenanceRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.create_intervention(&data)?,
    })
}

#[tauri::command]
pub fn close_maintenance_intervention(
    paths: State<'_, AppPaths>,
    data: CloseInterventionRequest,
) -> Result<ApiResponse<bool>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = MaintenanceRepository::new(&connection);
    repository.close_intervention(&data)?;
    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn get_maintenance_history(
    paths: State<'_, AppPaths>,
    equipement_id: i32,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = MaintenanceRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.history_by_equipment(equipement_id)?,
    })
}
