use serde::Deserialize;
use tauri::State;

use crate::{app::state::AppPaths, models::ApiResponse, services::barcode_service::BarcodeService};

#[derive(Debug, Deserialize)]
pub struct BarcodeRequest {
    pub value: Option<String>,
    pub id: Option<i32>,
    #[serde(default = "default_kind")]
    pub kind: String,
}

fn default_kind() -> String {
    "CODE128".to_string()
}

#[tauri::command]
pub fn generate_barcode_payload(
    _paths: State<'_, AppPaths>,
    data: BarcodeRequest,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let value = if let Some(id) = data.id {
        BarcodeService::generate_from_id(id)
    } else {
        data.value.unwrap_or_default().trim().to_string()
    };

    if !BarcodeService::validate(&value) {
        return Err("Code barcode invalide".to_string());
    }

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "kind": data.kind,
            "value": value,
            "label": value,
            "human_readable": value,
        }),
    })
}
