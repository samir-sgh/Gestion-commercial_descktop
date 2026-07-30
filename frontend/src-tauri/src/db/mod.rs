pub mod connection;
pub mod migrations;
pub mod schema;
pub mod seed;

use std::fs;

use tauri::{AppHandle, Manager};

use crate::app::config::*;
use crate::app::state::AppPaths;

use connection::open_connection;
use migrations::run_migrations;

pub fn init_database(app: &AppHandle) -> Result<AppPaths, String> {
    let app_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;

    fs::create_dir_all(&app_dir).map_err(|e| e.to_string())?;

    let db_path = app_dir.join(DB_NAME);
    copy_legacy_database_if_needed(&app_dir, &db_path)?;

    let products_images_dir = app_dir.join(PRODUCTS_IMAGES_DIR);
    let backups_dir = app_dir.join(BACKUPS_DIR);
    let exports_dir = app_dir.join(EXPORTS_DIR);
    let reports_dir = app_dir.join(REPORTS_DIR);
    let logs_dir = app_dir.join(LOGS_DIR);
    let temp_dir = app_dir.join(TEMP_DIR);

    fs::create_dir_all(&products_images_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&backups_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&exports_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&reports_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&logs_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&temp_dir).map_err(|e| e.to_string())?;

    let conn = open_connection(&db_path).map_err(|e| e.to_string())?;

    run_migrations(&conn).map_err(|e| e.to_string())?;

    Ok(AppPaths {
        app_dir,
        db_path,
        products_images_dir,
        backups_dir,
        exports_dir,
        reports_dir,
        logs_dir,
        temp_dir,
    })
}

fn copy_legacy_database_if_needed(
    app_dir: &std::path::Path,
    db_path: &std::path::Path,
) -> Result<(), String> {
    if db_path.exists() {
        return Ok(());
    }

    let Some(parent_dir) = app_dir.parent() else {
        return Ok(());
    };

    let mut candidates = Vec::new();
    for entry in fs::read_dir(parent_dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        if path == app_dir || !path.is_dir() {
            continue;
        }

        let candidate = path.join(DB_NAME);
        if candidate.exists() {
            candidates.push(candidate);
        }
    }

    if candidates.len() == 1 {
        fs::copy(&candidates[0], db_path).map_err(|e| e.to_string())?;
    }

    Ok(())
}
