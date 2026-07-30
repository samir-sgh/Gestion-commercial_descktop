#![allow(dead_code)]

use tauri::State;

use rusqlite::params;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::{ApiResponse, CreateDevisRequest, Devis, DevisFilter, PaginatedResponse, Pagination},
    repositories::devis_repository::DevisRepository,
    utils::{generate_uuid, now},
};

#[tauri::command]
pub fn get_devis(
    paths: State<'_, AppPaths>,
    params: Option<DevisFilter>,
) -> Result<ApiResponse<PaginatedResponse<Devis>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = DevisRepository::new(&conn);

    let filter = params.unwrap_or(DevisFilter {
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
pub fn get_devis_by_id(paths: State<'_, AppPaths>, id: i32) -> Result<ApiResponse<Devis>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = DevisRepository::new(&conn);

    let devis = repo
        .find_by_id(id)?
        .ok_or_else(|| "Devis introuvable".to_string())?;

    Ok(ApiResponse {
        success: true,
        data: devis,
    })
}

#[tauri::command]
pub fn create_devis(
    paths: State<'_, AppPaths>,
    data: CreateDevisRequest,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = DevisRepository::new(&conn);

    let id = repo.create(&data)?;

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({ "id": id }),
    })
}

#[tauri::command]
pub fn update_devis_statut(
    paths: State<'_, AppPaths>,
    id: i32,
    statut: String,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = DevisRepository::new(&conn);

    repo.update_statut(id, &statut)?;

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn convertir_devis(
    paths: State<'_, AppPaths>,
    id: i32,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let repo = DevisRepository::new(&conn);

    let devis = repo
        .find_by_id(id)?
        .ok_or_else(|| "Devis introuvable".to_string())?;

    if devis.statut != "ACCEPTE" {
        return Err("Seuls les devis avec le statut ACCEPTE peuvent être convertis".to_string());
    }

    let fac_uuid = generate_uuid();
    let fac_numero = get_next_facture_numero(&conn)?;
    let timestamp = now();

    conn.execute_batch("BEGIN TRANSACTION")
        .map_err(|e| e.to_string())?;

    let result = (|| -> Result<i32, String> {
        conn.execute(
            "
            INSERT INTO factures (
                uuid, numero, devis_id, client_id, type,
                date_emission, date_echeance, etat,
                remise_globale, total_ht, total_tva, total_ttc,
                montant_paye, solde_restant,
                notes_client, created_at
            )
            VALUES (?1, ?2, ?3, ?4, 'FACTURE', ?5, ?6, 'NON_PAYEE', ?7, ?8, ?9, ?10, 0, ?10, ?11, ?12)
            ",
            params![
                fac_uuid,
                fac_numero,
                devis.id,
                devis.client_id,
                devis.date_emission,
                devis.date_validite,
                devis.remise_globale,
                devis.total_ht,
                devis.total_tva,
                devis.total_ttc,
                devis.notes_client,
                timestamp,
            ],
        )
        .map_err(|e| e.to_string())?;

        let facture_id = conn.last_insert_rowid() as i32;

        for ligne in &devis.lignes {
            conn.execute(
                "
                INSERT INTO facture_lignes (
                    uuid, facture_id, produit_id, description,
                    quantite, prix_unitaire_ht, remise, total_ht
                )
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                ",
                params![
                    generate_uuid(),
                    facture_id,
                    ligne.produit_id,
                    ligne.description,
                    ligne.quantite,
                    ligne.prix_unitaire_ht,
                    ligne.remise,
                    ligne.total_ht,
                ],
            )
            .map_err(|e| e.to_string())?;
        }

        Ok(facture_id)
    })();

    match result {
        Ok(facture_id) => {
            conn.execute_batch("COMMIT").map_err(|e| e.to_string())?;

            repo.update_statut(id, "CONVERTI")?;

            Ok(ApiResponse {
                success: true,
                data: serde_json::json!({ "facture_id": facture_id }),
            })
        }
        Err(e) => {
            conn.execute_batch("ROLLBACK").map_err(|e| e.to_string())?;
            Err(e)
        }
    }
}

fn get_next_facture_numero(conn: &rusqlite::Connection) -> Result<String, String> {
    let max_numero: Option<String> = conn
        .query_row("SELECT MAX(numero) FROM factures", [], |row| {
            row.get::<_, Option<String>>(0)
        })
        .map_err(|e| e.to_string())?;

    let next_num = match max_numero {
        Some(numero) => {
            let parts: Vec<&str> = numero.split('-').collect();
            if parts.len() == 2 {
                let num: i64 = parts[1].parse().unwrap_or(0);
                num + 1
            } else {
                1
            }
        }
        None => 1,
    };

    Ok(format!("FAC-{:06}", next_num))
}
