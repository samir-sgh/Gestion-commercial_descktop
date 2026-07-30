use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::{
        ApiResponse, ClientFilter, CreateClientRequest, PaginatedResponse, Pagination,
        UpdateClientRequest,
    },
    repositories::client_repository::ClientRepository,
};
use tauri::State;

#[tauri::command]
pub fn get_clients(
    paths: State<'_, AppPaths>,
    params: Option<ClientFilter>,
) -> Result<ApiResponse<PaginatedResponse<crate::models::Client>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = ClientRepository::new(&conn);

    let filter = params.unwrap_or_default();

    let page = repo.search(&filter).map_err(|e| e.to_string())?;

    let total_pages = if page.page_size == 0 {
        1
    } else {
        ((page.total as f64) / (page.page_size as f64)).ceil() as i32
    };

    Ok(ApiResponse {
        success: true,
        data: PaginatedResponse {
            data: page.data,
            pagination: Pagination {
                total: page.total,
                page: page.page as i32,
                total_pages,
            },
        },
    })
}

#[tauri::command]
pub fn get_client_by_id(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<crate::models::Client>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = ClientRepository::new(&conn);

    let client = repo
        .find_by_id(id)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Client introuvable".to_string())?;

    Ok(ApiResponse {
        success: true,
        data: client,
    })
}

#[tauri::command]
pub fn create_client(
    paths: State<'_, AppPaths>,
    data: CreateClientRequest,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = ClientRepository::new(&conn);

    let mut duplicates: Vec<serde_json::Value> = Vec::new();

    if let Some(ref ice) = data.ice {
        if !ice.trim().is_empty() {
            let count = repo
                .count_by_ice(ice, data.exclude_id)
                .map_err(|e| e.to_string())?;
            if count > 0 {
                duplicates.push(serde_json::json!({
                    "field": "ice",
                    "value": ice.trim(),
                    "message": format!("Un client avec l'ICE '{}' existe déjà", ice.trim())
                }));
            }
        }
    }

    if let Some(ref telephone) = data.telephone {
        if !telephone.trim().is_empty() {
            let count = repo
                .count_by_telephone(telephone, data.exclude_id)
                .map_err(|e| e.to_string())?;
            if count > 0 {
                duplicates.push(serde_json::json!({
                    "field": "telephone",
                    "value": telephone.trim(),
                    "message": format!("Un client avec le téléphone '{}' existe déjà", telephone.trim())
                }));
            }
        }
    }

    if !duplicates.is_empty() {
        return Ok(ApiResponse {
            success: true,
            data: serde_json::json!({
                "warning": true,
                "duplicates": duplicates
            }),
        });
    }

    let new_id = repo.create(&data).map_err(|e| e.to_string())?;

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "warning": false,
            "duplicates": [],
            "id": new_id
        }),
    })
}

#[tauri::command]
pub fn update_client(
    paths: State<'_, AppPaths>,
    id: i32,
    data: UpdateClientRequest,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = ClientRepository::new(&conn);

    repo.update(id, &data).map_err(|e| e.to_string())?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn delete_client(paths: State<'_, AppPaths>, id: i32) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = ClientRepository::new(&conn);

    repo.soft_delete(id).map_err(|e| e.to_string())?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn activate_client(paths: State<'_, AppPaths>, id: i32) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = ClientRepository::new(&conn);

    repo.set_active(id, true).map_err(|e| e.to_string())?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn remove_client(paths: State<'_, AppPaths>, id: i32) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = ClientRepository::new(&conn);

    repo.hard_delete(id).map_err(|e| e.to_string())?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn get_client_stats(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;

    let ca_total: f64 = conn
        .query_row(
            "
            SELECT COALESCE(SUM(total_ttc), 0)
            FROM factures
            WHERE client_id = ?1
              AND deleted_at IS NULL
              AND etat != 'ANNULEE'
            ",
            rusqlite::params![id],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    let nb_factures: i64 = conn
        .query_row(
            "
            SELECT COUNT(*)
            FROM factures
            WHERE client_id = ?1
              AND deleted_at IS NULL
            ",
            rusqlite::params![id],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    let nb_devis: i64 = conn
        .query_row(
            "
            SELECT COUNT(*)
            FROM devis
            WHERE client_id = ?1
              AND deleted_at IS NULL
            ",
            rusqlite::params![id],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    let montant_impaye: f64 = conn
        .query_row(
            "
            SELECT COALESCE(SUM(solde_restant), 0)
            FROM factures
            WHERE client_id = ?1
              AND deleted_at IS NULL
              AND etat != 'ANNULEE'
              AND solde_restant > 0
            ",
            rusqlite::params![id],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "ca_total": ca_total,
            "nb_factures": nb_factures,
            "nb_devis": nb_devis,
            "montant_impaye": montant_impaye
        }),
    })
}

#[tauri::command]
pub fn get_client_transactions(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;

    let mut transactions: Vec<serde_json::Value> = Vec::new();

    let mut stmt = conn
        .prepare(
            "
            SELECT id, numero, 'DEVIS' as doc_type, date_emission, statut, total_ttc, 0 as solde_restant
            FROM devis
            WHERE client_id = ?1
              AND deleted_at IS NULL
            ORDER BY date_emission DESC
            ",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(rusqlite::params![id], |row| {
            Ok(serde_json::json!({
                "id": row.get::<_, i32>(0)?,
                "numero": row.get::<_, String>(1)?,
                "doc_type": row.get::<_, String>(2)?,
                "date_emission": row.get::<_, Option<String>>(3)?,
                "statut": row.get::<_, String>(4)?,
                "total_ttc": row.get::<_, f64>(5)?,
                "solde_restant": row.get::<_, f64>(6)?
            }))
        })
        .map_err(|e| e.to_string())?;

    for row in rows {
        transactions.push(row.map_err(|e| e.to_string())?);
    }

    let mut stmt = conn
        .prepare(
            "
            SELECT id, numero, type as doc_type, date_emission, etat as statut, total_ttc, solde_restant
            FROM factures
            WHERE client_id = ?1
              AND deleted_at IS NULL
            ORDER BY date_emission DESC
            ",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(rusqlite::params![id], |row| {
            Ok(serde_json::json!({
                "id": row.get::<_, i32>(0)?,
                "numero": row.get::<_, String>(1)?,
                "doc_type": row.get::<_, String>(2)?,
                "date_emission": row.get::<_, Option<String>>(3)?,
                "statut": row.get::<_, String>(4)?,
                "total_ttc": row.get::<_, f64>(5)?,
                "solde_restant": row.get::<_, f64>(6)?
            }))
        })
        .map_err(|e| e.to_string())?;

    for row in rows {
        transactions.push(row.map_err(|e| e.to_string())?);
    }

    Ok(ApiResponse {
        success: true,
        data: transactions,
    })
}

#[tauri::command]
pub fn get_client_notes(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<Vec<crate::models::ClientNote>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = ClientRepository::new(&conn);

    let notes = repo.get_notes(id).map_err(|e| e.to_string())?;

    Ok(ApiResponse {
        success: true,
        data: notes,
    })
}

#[tauri::command]
pub fn add_client_note(
    paths: State<'_, AppPaths>,
    client_id: i32,
    contenu: String,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = ClientRepository::new(&conn);

    repo.add_note(client_id, &contenu, None)
        .map_err(|e| e.to_string())?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn delete_client_note(
    paths: State<'_, AppPaths>,
    client_id: i32,
    note_id: i32,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = ClientRepository::new(&conn);

    repo.delete_note(client_id, note_id)
        .map_err(|e| e.to_string())?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn check_client_duplicates(
    paths: State<'_, AppPaths>,
    data: CreateClientRequest,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = ClientRepository::new(&conn);

    let mut duplicates: Vec<serde_json::Value> = Vec::new();

    if let Some(ref ice) = data.ice {
        if !ice.trim().is_empty() {
            let count = repo
                .count_by_ice(ice, data.exclude_id)
                .map_err(|e| e.to_string())?;
            if count > 0 {
                duplicates.push(serde_json::json!({
                    "field": "ice",
                    "value": ice.trim(),
                    "message": format!("Un client avec l'ICE '{}' existe déjà", ice.trim())
                }));
            }
        }
    }

    if let Some(ref telephone) = data.telephone {
        if !telephone.trim().is_empty() {
            let count = repo
                .count_by_telephone(telephone, data.exclude_id)
                .map_err(|e| e.to_string())?;
            if count > 0 {
                duplicates.push(serde_json::json!({
                    "field": "telephone",
                    "value": telephone.trim(),
                    "message": format!("Un client avec le téléphone '{}' existe déjà", telephone.trim())
                }));
            }
        }
    }

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "warning": !duplicates.is_empty(),
            "duplicates": duplicates
        }),
    })
}
