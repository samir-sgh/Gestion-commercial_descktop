#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateStockMouvementRequest {
    pub produit_id: i32,
    pub depot_id: Option<i32>,
    pub lot_id: Option<i32>,

    #[serde(rename = "type")]
    pub r#type: String,

    pub quantite: f64,
    pub reference_document: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateStockTransferRequest {
    pub produit_id: i32,
    pub depot_source_id: i32,
    pub depot_destination_id: i32,
    pub lot_id: Option<i32>,
    pub emplacement_source_id: Option<i32>,
    pub emplacement_destination_id: Option<i32>,
    pub quantite: f64,
    pub reference_document: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateInventaireSessionRequest {
    pub depot_id: i32,
    pub user_id: Option<i32>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateInventaireSessionRequest {
    pub id: i32,
    pub depot_id: i32,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpsertInventaireLigneRequest {
    pub session_id: i32,
    pub produit_id: i32,
    pub quantite_comptee: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AssignStockEmplacementRequest {
    pub produit_id: i32,
    pub depot_id: i32,
    pub emplacement_id: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateStockLotRequest {
    pub produit_id: i32,
    pub depot_id: i32,
    pub emplacement_id: Option<i32>,
    pub numero_lot: Option<String>,
    pub numero_serie: Option<String>,
    pub quantite: f64,
    pub date_expiration: Option<String>,
    pub statut: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateStockLotRequest {
    pub id: i32,
    pub produit_id: i32,
    pub depot_id: i32,
    pub emplacement_id: Option<i32>,
    pub numero_lot: Option<String>,
    pub numero_serie: Option<String>,
    pub quantite: f64,
    pub date_expiration: Option<String>,
    pub statut: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct StockLotFilter {
    pub produit_id: Option<i32>,
    pub depot_id: Option<i32>,
    pub emplacement_id: Option<i32>,
    pub search: Option<String>,
    pub statut: Option<String>,
    pub expiration_avant: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct StockMouvementFilter {
    pub produit_id: Option<i32>,
    pub depot_id: Option<i32>,
    pub emplacement_id: Option<i32>,

    #[serde(rename = "type")]
    pub r#type: Option<String>,

    pub date_debut: Option<String>,
    pub date_fin: Option<String>,
    pub limit: Option<i64>,

    pub page: Option<i64>,
    pub page_size: Option<i64>,
}
