use std::collections::HashMap;
use std::fs;

use rusqlite::params;
use serde::Deserialize;
use tauri::State;

use crate::{
    app::state::AppPaths, db::connection::open_connection, models::ApiResponse,
    services::log_service::LogService, utils::now,
};

#[tauri::command]
pub fn create_backup(paths: State<'_, AppPaths>) -> Result<ApiResponse<serde_json::Value>, String> {
    fs::create_dir_all(&paths.backups_dir).map_err(|e| e.to_string())?;

    let timestamp = now().replace([':', ' ', '-'], "").replace('T', "_");
    let filename = format!("backup_gc_{}.db", timestamp);
    let backup_path = paths.backups_dir.join(&filename);

    fs::copy(&paths.db_path, &backup_path).map_err(|e| e.to_string())?;
    if let Ok(conn) = open_connection(&paths.db_path) {
        let _ = LogService::audit(
            &conn,
            None,
            "SETTINGS",
            "BACKUP_CREATE",
            None,
            Some(&filename),
        );
    }

    let size_bytes = fs::metadata(&backup_path).map_err(|e| e.to_string())?.len();

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "filename": filename,
            "path": backup_path.to_string_lossy(),
            "size_bytes": size_bytes,
            "created_at": now()
        }),
    })
}

#[derive(Debug, Deserialize)]
pub struct CompanySettingsPayload {
    pub values: HashMap<String, String>,
}

const COMPANY_SETTING_KEYS: &[&str] = &[
    "company_name",
    "company_logo",
    "app_icon_source",
    "company_ice",
    "company_rc",
    "company_if",
    "company_patente",
    "company_address",
    "company_phone",
    "company_email",
    "currency",
    "default_tva",
    "numbering_facture_prefix",
    "numbering_facture_next",
    "numbering_devis_prefix",
    "numbering_devis_next",
    "numbering_bc_prefix",
    "numbering_bc_next",
    "numbering_br_prefix",
    "numbering_br_next",
    "bank_name",
    "bank_iban",
    "bank_swift",
    "print_header_note",
    "print_logo_position",
    "print_template_facture",
    "print_template_devis",
    "print_template_ticket",
    "print_blocks_facture",
    "print_blocks_devis",
    "print_blocks_bc",
    "print_blocks_br",
    "print_footer",
];

fn default_company_settings() -> HashMap<String, String> {
    HashMap::from([
        ("company_name".to_string(), "Ma Société".to_string()),
        ("company_logo".to_string(), "".to_string()),
        ("app_icon_source".to_string(), "".to_string()),
        ("company_ice".to_string(), "".to_string()),
        ("company_rc".to_string(), "".to_string()),
        ("company_if".to_string(), "".to_string()),
        ("company_patente".to_string(), "".to_string()),
        ("company_address".to_string(), "".to_string()),
        ("company_phone".to_string(), "".to_string()),
        ("company_email".to_string(), "".to_string()),
        ("currency".to_string(), "MAD".to_string()),
        ("default_tva".to_string(), "20".to_string()),
        ("numbering_facture_prefix".to_string(), "FAC".to_string()),
        ("numbering_facture_next".to_string(), "1".to_string()),
        ("numbering_devis_prefix".to_string(), "DEV".to_string()),
        ("numbering_devis_next".to_string(), "1".to_string()),
        ("numbering_bc_prefix".to_string(), "BC".to_string()),
        ("numbering_bc_next".to_string(), "1".to_string()),
        ("numbering_br_prefix".to_string(), "BR".to_string()),
        ("numbering_br_next".to_string(), "1".to_string()),
        ("bank_name".to_string(), "".to_string()),
        ("bank_iban".to_string(), "".to_string()),
        ("bank_swift".to_string(), "".to_string()),
        ("print_header_note".to_string(), "".to_string()),
        ("print_logo_position".to_string(), "left".to_string()),
        ("print_template_facture".to_string(), "standard".to_string()),
        ("print_template_devis".to_string(), "standard".to_string()),
        ("print_template_ticket".to_string(), "compact".to_string()),
        (
            "print_blocks_facture".to_string(),
            serde_json::json!({"company":true,"client":true,"meta":true,"notes":true,"table":true,"totals":true,"footer":true,"bank":true,"reference":true}).to_string(),
        ),
        (
            "print_blocks_devis".to_string(),
            serde_json::json!({"company":true,"client":true,"meta":true,"notes":true,"table":true,"totals":true,"footer":true,"bank":true,"reference":true}).to_string(),
        ),
        (
            "print_blocks_bc".to_string(),
            serde_json::json!({"company":true,"client":true,"meta":true,"notes":true,"table":true,"totals":true,"footer":true,"bank":true,"reference":true}).to_string(),
        ),
        (
            "print_blocks_br".to_string(),
            serde_json::json!({"company":true,"client":true,"meta":true,"notes":true,"table":true,"totals":true,"footer":true,"bank":true,"reference":true}).to_string(),
        ),
        (
            "print_footer".to_string(),
            "Merci pour votre confiance".to_string(),
        ),
    ])
}

#[tauri::command]
pub fn get_company_settings(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<HashMap<String, String>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let mut values = default_company_settings();

    let mut stmt = conn
        .prepare("SELECT cle, valeur FROM parametres")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })
        .map_err(|e| e.to_string())?;

    for row in rows {
        let (key, value) = row.map_err(|e| e.to_string())?;
        if COMPANY_SETTING_KEYS.contains(&key.as_str()) {
            values.insert(key, value);
        }
    }

    Ok(ApiResponse {
        success: true,
        data: values,
    })
}

#[tauri::command]
pub fn save_company_settings(
    paths: State<'_, AppPaths>,
    data: CompanySettingsPayload,
) -> Result<ApiResponse<bool>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;

    for key in COMPANY_SETTING_KEYS {
        let value = data.values.get(*key).cloned().unwrap_or_default();
        conn.execute(
            "
            INSERT INTO parametres (cle, valeur)
            VALUES (?1, ?2)
            ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur
            ",
            params![key, value],
        )
        .map_err(|e| e.to_string())?;
    }

    let _ = LogService::audit(
        &conn,
        None,
        "SETTINGS",
        "COMPANY_SETTINGS_SAVE",
        None,
        Some("Paramètres entreprise"),
    );

    Ok(ApiResponse {
        success: true,
        data: true,
    })
}

#[tauri::command]
pub fn list_backups(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    fs::create_dir_all(&paths.backups_dir).map_err(|e| e.to_string())?;

    let mut backups = Vec::new();
    let entries = fs::read_dir(&paths.backups_dir).map_err(|e| e.to_string())?;

    for entry in entries {
        let entry = entry.map_err(|e| e.to_string())?;
        let metadata = entry.metadata().map_err(|e| e.to_string())?;

        if !metadata.is_file() {
            continue;
        }

        let filename = entry.file_name().to_string_lossy().to_string();
        if !filename.ends_with(".db") {
            continue;
        }

        let modified = metadata
            .modified()
            .ok()
            .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|duration| duration.as_secs())
            .unwrap_or(0);

        backups.push(serde_json::json!({
            "filename": filename,
            "path": entry.path().to_string_lossy(),
            "size_bytes": metadata.len(),
            "modified": modified
        }));
    }

    backups.sort_by(|a, b| b["modified"].as_u64().cmp(&a["modified"].as_u64()));

    Ok(ApiResponse {
        success: true,
        data: backups,
    })
}
