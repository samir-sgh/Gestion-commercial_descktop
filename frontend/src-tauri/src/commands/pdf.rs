use std::collections::HashMap;
use std::fs;

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::{app::state::AppPaths, models::ApiResponse, utils::now};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct PdfTemplate {
    pub key: String,
    pub name: String,
    pub paper_size: String,
    pub orientation: String,
    pub show_logo: bool,
    pub show_qr: bool,
    pub footer: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
pub struct PdfTemplateRequest {
    pub key: String,
    pub name: String,
    #[serde(default = "default_paper_size")]
    pub paper_size: String,
    #[serde(default = "default_orientation")]
    pub orientation: String,
    #[serde(default = "default_true")]
    pub show_logo: bool,
    #[serde(default)]
    pub show_qr: bool,
    #[serde(default)]
    pub footer: String,
}

fn default_true() -> bool { true }
fn default_paper_size() -> String { "A4".to_string() }
fn default_orientation() -> String { "portrait".to_string() }

fn templates_path(paths: &AppPaths) -> std::path::PathBuf {
    paths.exports_dir.join("pdf_templates.json")
}

fn load_templates(paths: &AppPaths) -> Result<HashMap<String, PdfTemplate>, String> {
    fs::create_dir_all(&paths.exports_dir).map_err(|e| e.to_string())?;
    let path = templates_path(paths);
    if !path.exists() {
        return Ok(HashMap::new());
    }

    let content = fs::read_to_string(path).map_err(|e| e.to_string())?;
    if content.trim().is_empty() {
        return Ok(HashMap::new());
    }

    serde_json::from_str(&content).map_err(|e| e.to_string())
}

fn save_templates(paths: &AppPaths, templates: &HashMap<String, PdfTemplate>) -> Result<(), String> {
    fs::create_dir_all(&paths.exports_dir).map_err(|e| e.to_string())?;
    fs::write(
        templates_path(paths),
        serde_json::to_string_pretty(templates).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_pdf_templates(paths: State<'_, AppPaths>) -> Result<ApiResponse<HashMap<String, PdfTemplate>>, String> {
    Ok(ApiResponse { success: true, data: load_templates(&paths)? })
}

#[tauri::command]
pub fn save_pdf_template(
    paths: State<'_, AppPaths>,
    data: PdfTemplateRequest,
) -> Result<ApiResponse<PdfTemplate>, String> {
    let mut templates = load_templates(&paths)?;
    let template = PdfTemplate {
        key: data.key.trim().to_string(),
        name: data.name.trim().to_string(),
        paper_size: data.paper_size,
        orientation: data.orientation,
        show_logo: data.show_logo,
        show_qr: data.show_qr,
        footer: data.footer,
        updated_at: now(),
    };

    templates.insert(template.key.clone(), template.clone());
    save_templates(&paths, &templates)?;

    Ok(ApiResponse { success: true, data: template })
}
