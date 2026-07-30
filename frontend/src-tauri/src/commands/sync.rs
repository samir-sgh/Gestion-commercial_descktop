use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::{app::state::AppPaths, models::ApiResponse, utils::now};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SyncEvent {
    pub id: String,
    pub entity: String,
    pub action: String,
    pub payload: serde_json::Value,
    pub status: String,
    pub created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct SyncEventRequest {
    pub entity: String,
    pub action: String,
    #[serde(default)]
    pub payload: serde_json::Value,
}

fn queue_path(paths: &AppPaths) -> PathBuf {
    paths.exports_dir.join("sync_queue.json")
}

fn ensure_parent(paths: &AppPaths) -> Result<(), String> {
    fs::create_dir_all(&paths.exports_dir).map_err(|e| e.to_string())
}

fn load_queue(paths: &AppPaths) -> Result<Vec<SyncEvent>, String> {
    ensure_parent(paths)?;
    let path = queue_path(paths);
    if !path.exists() {
        return Ok(Vec::new());
    }

    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    if content.trim().is_empty() {
      return Ok(Vec::new());
    }

    serde_json::from_str(&content).map_err(|e| e.to_string())
}

fn save_queue(paths: &AppPaths, queue: &[SyncEvent]) -> Result<(), String> {
    ensure_parent(paths)?;
    fs::write(queue_path(paths), serde_json::to_string_pretty(queue).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_sync_queue(paths: State<'_, AppPaths>) -> Result<ApiResponse<Vec<SyncEvent>>, String> {
    Ok(ApiResponse {
        success: true,
        data: load_queue(&paths)?,
    })
}

#[tauri::command]
pub fn enqueue_sync_event(
    paths: State<'_, AppPaths>,
    data: SyncEventRequest,
) -> Result<ApiResponse<SyncEvent>, String> {
    let mut queue = load_queue(&paths)?;
    let event = SyncEvent {
        id: uuid::Uuid::new_v4().to_string(),
        entity: data.entity.trim().to_string(),
        action: data.action.trim().to_string(),
        payload: data.payload,
        status: "PENDING".to_string(),
        created_at: now(),
    };

    queue.push(event.clone());
    save_queue(&paths, &queue)?;

    Ok(ApiResponse {
        success: true,
        data: event,
    })
}

#[tauri::command]
pub fn flush_sync_queue(paths: State<'_, AppPaths>) -> Result<ApiResponse<usize>, String> {
    let queue = load_queue(&paths)?;
    let empty: Vec<SyncEvent> = Vec::new();
    save_queue(&paths, &empty)?;

    Ok(ApiResponse {
        success: true,
        data: queue.len(),
    })
}

#[tauri::command]
pub fn export_sync_bundle(paths: State<'_, AppPaths>) -> Result<ApiResponse<serde_json::Value>, String> {
    let queue = load_queue(&paths)?;
    let filename = format!("sync_bundle_{}.json", now().replace([':', ' ', '-'], "").replace('T', "_"));
    let destination = paths.exports_dir.join(&filename);

    ensure_parent(&paths)?;
    fs::write(
        &destination,
        serde_json::to_string_pretty(&serde_json::json!({
            "created_at": now(),
            "count": queue.len(),
            "events": queue,
        }))
        .map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "filename": filename,
            "path": destination.to_string_lossy(),
        }),
    })
}
