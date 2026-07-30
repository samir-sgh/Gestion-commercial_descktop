use std::fs;

use serde::Deserialize;
use tauri::State;

use crate::{app::state::AppPaths, db::connection::open_connection, models::ApiResponse};

#[derive(Debug, Deserialize)]
pub struct BankStatementImportRequest {
    pub content: String,
}

#[derive(Debug, Deserialize)]
pub struct BankMatchRequest {
    pub reference: String,
    pub amount: f64,
}

fn parse_amount(value: &str) -> Option<f64> {
    let normalized = value.trim().replace(',', ".");
    normalized.parse::<f64>().ok()
}

fn split_record(line: &str) -> Vec<String> {
    if line.contains(';') {
        line.split(';').map(|value| value.trim().to_string()).collect()
    } else {
        line.split(',').map(|value| value.trim().to_string()).collect()
    }
}

#[tauri::command]
pub fn import_bank_statement(
    _paths: State<'_, AppPaths>,
    data: BankStatementImportRequest,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let rows = data
        .content
        .lines()
        .filter(|line| !line.trim().is_empty())
        .skip(1)
        .filter_map(|line| {
            let columns = split_record(line);
            if columns.len() < 3 {
                return None;
            }

            Some(serde_json::json!({
                "date": columns.get(0).cloned().unwrap_or_default(),
                "reference": columns.get(1).cloned().unwrap_or_default(),
                "amount": parse_amount(columns.get(2).map(|value| value.as_str()).unwrap_or("0")).unwrap_or(0.0),
                "description": columns.get(3).cloned().unwrap_or_default(),
            }))
        })
        .collect::<Vec<_>>();

    Ok(ApiResponse { success: true, data: rows })
}

#[tauri::command]
pub fn match_bank_statement(
    paths: State<'_, AppPaths>,
    data: BankMatchRequest,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "
            SELECT f.id, f.numero, TRIM(COALESCE(c.nom, '') || ' ' || COALESCE(c.prenom, '')) AS client,
                   f.total_ttc, f.solde_restant, f.etat
            FROM factures f
            LEFT JOIN clients c ON c.id = f.client_id
            WHERE f.deleted_at IS NULL AND COALESCE(f.solde_restant, 0) > 0
            ORDER BY f.date_emission DESC, f.id DESC
            LIMIT 200
            ",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            let numero: String = row.get(1)?;
            let total_ttc: f64 = row.get(3)?;
            let solde_restant: f64 = row.get(4)?;
            let score = if numero.to_lowercase().contains(&data.reference.to_lowercase()) {
                100
            } else if (solde_restant - data.amount).abs() < 0.01 {
                80
            } else {
                20
            };

            Ok(serde_json::json!({
                "id": row.get::<_, i32>(0)?,
                "numero": numero,
                "client": row.get::<_, String>(2)?,
                "total_ttc": total_ttc,
                "solde_restant": solde_restant,
                "etat": row.get::<_, String>(5)?,
                "match_score": score,
            }))
        })
        .map_err(|e| e.to_string())?;

    let mut matches = Vec::new();
    for row in rows {
        matches.push(row.map_err(|e| e.to_string())?);
    }

    Ok(ApiResponse { success: true, data: matches })
}

#[tauri::command]
pub fn save_reconciliation_export(
    paths: State<'_, AppPaths>,
    content: String,
) -> Result<ApiResponse<String>, String> {
    fs::create_dir_all(&paths.exports_dir).map_err(|e| e.to_string())?;
    let filename = format!("reconciliation_{}.csv", chrono::Utc::now().timestamp());
    let path = paths.exports_dir.join(&filename);
    fs::write(&path, content).map_err(|e| e.to_string())?;

    Ok(ApiResponse {
        success: true,
        data: path.to_string_lossy().to_string(),
    })
}
