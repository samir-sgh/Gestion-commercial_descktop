#![allow(dead_code)]

use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::{
        ApiResponse, BonCommande, BonCommandeFilter, CreateBonCommandeRequest, PaginatedResponse,
        Pagination,
    },
    repositories::bon_commande_repository::BonCommandeRepository,
};

#[tauri::command]
pub fn get_bons_commande(
    paths: State<'_, AppPaths>,
    params: Option<BonCommandeFilter>,
) -> Result<ApiResponse<PaginatedResponse<BonCommande>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = BonCommandeRepository::new(&conn);

    let filter = params.unwrap_or(BonCommandeFilter {
        search: None,
        statut: None,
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
pub fn get_bon_commande_by_id(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<BonCommande>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = BonCommandeRepository::new(&conn);

    let bc = repo
        .find_by_id(id)?
        .ok_or_else(|| "Bon de commande introuvable".to_string())?;

    Ok(ApiResponse {
        success: true,
        data: bc,
    })
}

#[tauri::command]
pub fn create_bon_commande(
    paths: State<'_, AppPaths>,
    data: CreateBonCommandeRequest,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = BonCommandeRepository::new(&conn);

    let id = repo.create(&data)?;

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({ "id": id }),
    })
}

#[tauri::command]
pub fn update_bon_commande_statut(
    paths: State<'_, AppPaths>,
    id: i32,
    statut: String,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = BonCommandeRepository::new(&conn);

    repo.update_statut(id, &statut)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn download_bon_commande_pdf(
    _paths: State<'_, AppPaths>,
    _id: i32,
) -> Result<ApiResponse<String>, String> {
    Ok(ApiResponse {
        success: true,
        data: "PDF generation not yet implemented".to_string(),
    })
}
