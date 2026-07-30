#![allow(dead_code)]

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::{ApiResponse, CreateFactureRequest, Facture, FactureFilter, PaginatedResponse},
    repositories::facture_repository::FactureRepository,
    services::log_service::LogService,
};
use tauri::State;

#[tauri::command]
pub fn get_factures(
    paths: State<'_, AppPaths>,
    params: Option<FactureFilter>,
) -> Result<ApiResponse<PaginatedResponse<Facture>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = FactureRepository::new(&conn);
    let filter = params.unwrap_or(FactureFilter {
        search: None,
        statut: None,
        impayee: None,
        page: None,
        page_size: None,
    });

    let page = repo.search(&filter)?;

    Ok(ApiResponse {
        success: true,
        data: PaginatedResponse {
            data: page.data,
            pagination: crate::models::Pagination {
                total: page.total,
                page: page.page as i32,
                total_pages: super::super::repositories::base_repository::calc_total_pages(
                    page.total,
                    page.page_size,
                ),
            },
        },
    })
}

#[tauri::command]
pub fn get_facture_by_id(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<Facture>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = FactureRepository::new(&conn);

    match repo.find_by_id(id).map_err(|e| e.to_string())? {
        Some(facture) => Ok(ApiResponse {
            success: true,
            data: facture,
        }),
        None => Err(format!("Facture introuvable: {}", id)),
    }
}

#[tauri::command]
pub fn create_facture(
    paths: State<'_, AppPaths>,
    data: CreateFactureRequest,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = FactureRepository::new(&conn);

    let id = repo.create(&data)?;
    let _ = LogService::audit(
        &conn,
        None,
        "INVOICES",
        "CREATE",
        Some(id),
        Some("Facture créée"),
    );

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({ "id": id }),
    })
}

#[tauri::command]
pub fn update_facture_statut(
    paths: State<'_, AppPaths>,
    id: i32,
    statut: String,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = FactureRepository::new(&conn);

    repo.update_statut(id, &statut)?;
    let _ = LogService::audit(
        &conn,
        None,
        "INVOICES",
        "STATUS_CHANGE",
        Some(id),
        Some(&statut),
    );

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn add_facture_paiement(
    paths: State<'_, AppPaths>,
    id: i32,
    montant: f64,
    mode: String,
    reference: Option<String>,
    _date: Option<String>,
    notes: Option<String>,
    caisse_session_id: Option<i32>,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = FactureRepository::new(&conn);

    let _paiement_id = repo
        .add_paiement(
            id,
            montant,
            &mode,
            reference.as_deref(),
            notes.as_deref(),
            caisse_session_id,
        )
        .map_err(|e| e.to_string())?;
    let _ = LogService::audit(
        &conn,
        None,
        "INVOICES",
        "PAYMENT_CHANGE",
        Some(id),
        Some("Paiement ajouté"),
    );

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({ "success": true }),
    })
}
