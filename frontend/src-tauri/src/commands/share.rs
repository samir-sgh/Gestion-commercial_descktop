use serde::Deserialize;
use tauri::State;

use crate::{app::state::AppPaths, models::ApiResponse};

#[derive(Debug, Deserialize)]
pub struct ShareDocumentRequest {
    pub document_type: String,
    pub reference: String,
    #[serde(default)]
    pub customer_name: String,
    #[serde(default)]
    pub email: String,
    #[serde(default)]
    pub phone: String,
    #[serde(default)]
    pub amount: f64,
}

fn encode_component(value: &str) -> String {
    value
        .chars()
        .map(|ch| match ch {
            'A'..='Z' | 'a'..='z' | '0'..='9' | '-' | '_' | '.' | '~' => ch.to_string(),
            ' ' => "%20".to_string(),
            '\n' => "%0A".to_string(),
            _ => format!("%{:02X}", ch as u32),
        })
        .collect::<String>()
}

#[tauri::command]
pub fn build_share_payload(
    _paths: State<'_, AppPaths>,
    data: ShareDocumentRequest,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let title = match data.document_type.to_lowercase().as_str() {
        "quote" | "devis" => "Devis",
        "delivery" | "bon_livraison" | "reception" => "Document",
        _ => "Facture",
    };

    let message = if data.customer_name.trim().is_empty() {
        format!("{} {} - {:.2}", title, data.reference, data.amount)
    } else {
        format!("Bonjour {}, voici votre {} {} d'un montant de {:.2}.", data.customer_name, title.to_lowercase(), data.reference, data.amount)
    };

    let whatsapp_url = if data.phone.trim().is_empty() {
        String::new()
    } else {
        format!("https://wa.me/{}?text={}", data.phone.trim(), encode_component(&message))
    };

    let mailto_url = if data.email.trim().is_empty() {
        String::new()
    } else {
        format!(
            "mailto:{}?subject={}&body={}",
            data.email.trim(),
            encode_component(&format!("{} {}", title, data.reference)),
            encode_component(&message)
        )
    };

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "message": message,
            "whatsapp_url": whatsapp_url,
            "mailto_url": mailto_url,
        }),
    })
}
