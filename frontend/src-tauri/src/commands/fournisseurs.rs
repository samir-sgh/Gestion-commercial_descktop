#![allow(dead_code)]

use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::{
        ApiResponse, CreateFournisseurRequest, Fournisseur, FournisseurFilter, PaginatedResponse,
        Pagination, UpdateFournisseurRequest,
    },
    repositories::{
        base_repository::{calc_total_pages, Repository},
        fournisseur_repository::FournisseurRepository,
    },
};

#[tauri::command]
pub fn get_fournisseurs(
    paths: State<'_, AppPaths>,
    params: Option<FournisseurFilter>,
) -> Result<ApiResponse<PaginatedResponse<Fournisseur>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repository = FournisseurRepository::new(&conn);
    let filter = params.unwrap_or_default();
    let page_result = repository.search(&filter)?;

    Ok(ApiResponse {
        success: true,
        data: PaginatedResponse {
            data: page_result.data,
            pagination: Pagination {
                total: page_result.total,
                page: page_result.page as i32,
                total_pages: calc_total_pages(page_result.total, page_result.page_size),
            },
        },
    })
}

#[tauri::command]
pub fn get_fournisseur_by_id(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<Fournisseur>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repository = FournisseurRepository::new(&conn);

    let fournisseur = repository
        .find_by_id(id)?
        .ok_or_else(|| "Fournisseur introuvable".to_string())?;

    Ok(ApiResponse {
        success: true,
        data: fournisseur,
    })
}

#[tauri::command]
pub fn get_fournisseur_product_prices(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repository = FournisseurRepository::new(&conn);
    let data = repository.product_prices(id)?;

    Ok(ApiResponse {
        success: true,
        data,
    })
}

#[tauri::command]
pub fn get_fournisseur_purchase_history(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repository = FournisseurRepository::new(&conn);
    let data = repository.purchase_history(id)?;

    Ok(ApiResponse {
        success: true,
        data,
    })
}

#[tauri::command]
pub fn create_fournisseur(
    paths: State<'_, AppPaths>,
    data: CreateFournisseurRequest,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repository = FournisseurRepository::new(&conn);
    let id = repository.create(&data)?;

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({ "id": id }),
    })
}

#[tauri::command]
pub fn update_fournisseur(
    paths: State<'_, AppPaths>,
    id: i32,
    mut data: UpdateFournisseurRequest,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repository = FournisseurRepository::new(&conn);

    data.id = id;
    repository.update(&data)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn delete_fournisseur(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repository = FournisseurRepository::new(&conn);
    let actif = repository.toggle_active(id)?;

    Ok(ApiResponse {
        success: true,
        data: actif,
    })
}
