#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateDevisLigneRequest {
    pub produit_id: Option<i32>,
    pub description: String,
    pub quantite: f64,
    pub prix_unitaire_ht: f64,
    pub remise: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateDevisRequest {
    pub client_id: i32,
    pub date_emission: String,
    pub date_validite: String,
    pub remise_globale: f64,
    pub notes_client: Option<String>,
    pub lignes: Vec<CreateDevisLigneRequest>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdateDevisStatutRequest {
    pub id: i32,
    pub statut: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct DevisFilter {
    pub search: Option<String>,
    pub statut: Option<String>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}
