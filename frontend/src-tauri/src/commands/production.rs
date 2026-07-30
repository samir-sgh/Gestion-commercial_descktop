use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::ApiResponse,
    repositories::production_repository::{
        CreateOrdreFabricationRequest, ProductionRepository, SaveBomRequest,
    },
};

#[tauri::command]
pub fn get_production_boms(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = ProductionRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.list_boms()?,
    })
}

#[tauri::command]
pub fn get_production_bom(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = ProductionRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.get_bom(id)?,
    })
}

#[tauri::command]
pub fn save_production_bom(
    paths: State<'_, AppPaths>,
    data: SaveBomRequest,
) -> Result<ApiResponse<i32>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = ProductionRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.save_bom(&data)?,
    })
}

#[tauri::command]
pub fn get_ordres_fabrication(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = ProductionRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.list_ordres()?,
    })
}

#[tauri::command]
pub fn get_ordre_fabrication(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = ProductionRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.get_ordre(id)?,
    })
}

#[tauri::command]
pub fn create_ordre_fabrication(
    paths: State<'_, AppPaths>,
    data: CreateOrdreFabricationRequest,
) -> Result<ApiResponse<i32>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = ProductionRepository::new(&connection);
    Ok(ApiResponse {
        success: true,
        data: repository.create_ordre(&data)?,
    })
}

#[tauri::command]
pub fn validate_ordre_fabrication(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<bool>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    let repository = ProductionRepository::new(&connection);
    repository.validate_ordre(id)?;
    Ok(ApiResponse {
        success: true,
        data: true,
    })
}
