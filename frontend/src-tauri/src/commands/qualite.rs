use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::ApiResponse,
    repositories::qualite_repository::{
        CloseActionRequest, CreateActionRequest, CreateControleRequest, CreateDocumentRequest,
        QualiteRepository,
    },
};

#[tauri::command]
pub fn get_qualite_controles(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: QualiteRepository::new(&connection).list_controles()?,
    })
}

#[tauri::command]
pub fn create_qualite_controle(
    paths: State<'_, AppPaths>,
    data: CreateControleRequest,
) -> Result<ApiResponse<i32>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: QualiteRepository::new(&connection).create_controle(&data)?,
    })
}

#[tauri::command]
pub fn get_qualite_non_conformites(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: QualiteRepository::new(&connection).list_non_conformites()?,
    })
}

#[tauri::command]
pub fn get_qualite_actions(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: QualiteRepository::new(&connection).list_actions()?,
    })
}

#[tauri::command]
pub fn create_qualite_action(
    paths: State<'_, AppPaths>,
    data: CreateActionRequest,
) -> Result<ApiResponse<i32>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: QualiteRepository::new(&connection).create_action(&data)?,
    })
}

#[tauri::command]
pub fn close_qualite_action(
    paths: State<'_, AppPaths>,
    data: CloseActionRequest,
) -> Result<ApiResponse<bool>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    QualiteRepository::new(&connection).close_action(&data)?;
    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn get_qualite_documents(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: QualiteRepository::new(&connection).list_documents()?,
    })
}

#[tauri::command]
pub fn create_qualite_document(
    paths: State<'_, AppPaths>,
    data: CreateDocumentRequest,
) -> Result<ApiResponse<i32>, String> {
    let connection = open_connection(&paths.db_path).map_err(|error| error.to_string())?;
    Ok(ApiResponse {
        success: true,
        data: QualiteRepository::new(&connection).create_document(&data)?,
    })
}
