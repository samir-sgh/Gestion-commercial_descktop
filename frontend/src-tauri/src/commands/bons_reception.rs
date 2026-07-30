#![allow(dead_code)]

use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::{
        ApiResponse, BonReception, BonReceptionFilter, CreateBonReceptionRequest,
        PaginatedResponse, Pagination,
    },
    repositories::bon_reception_repository::BonReceptionRepository,
};

#[tauri::command]
pub fn get_bons_reception(
    paths: State<'_, AppPaths>,
    params: Option<BonReceptionFilter>,
) -> Result<ApiResponse<PaginatedResponse<BonReception>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = BonReceptionRepository::new(&conn);

    let filter = params.unwrap_or(BonReceptionFilter {
        search: None,
        fournisseur_id: None,
        page: None,
        page_size: None,
    });

    let page = repo.search(&filter)?;

    Ok(ApiResponse {
        success: true,
        data: PaginatedResponse {
            data: page.data,
            pagination: Pagination {
                total: page.total,
                page: page.page as i32,
                total_pages: ((page.total as f64 / page.page_size as f64).ceil() as i32).max(1),
            },
        },
    })
}

#[tauri::command]
pub fn get_bon_reception_by_id(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<BonReception>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = BonReceptionRepository::new(&conn);

    let br = repo
        .find_by_id(id)?
        .ok_or_else(|| "Bon de réception introuvable".to_string())?;

    Ok(ApiResponse {
        success: true,
        data: br,
    })
}

#[tauri::command]
pub fn create_bon_reception(
    paths: State<'_, AppPaths>,
    data: CreateBonReceptionRequest,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = BonReceptionRepository::new(&conn);

    let id = repo.create(&data)?;

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({ "id": id }),
    })
}

#[tauri::command]
pub fn update_bon_reception_statut(
    paths: State<'_, AppPaths>,
    id: i32,
    statut: String,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = BonReceptionRepository::new(&conn);

    repo.update_statut(id, &statut)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}
