#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateFactureLigneRequest {
    pub produit_id: Option<i32>,
    pub description: String,
    pub quantite: f64,
    #[serde(default)]
    pub prix_unitaire_ht: f64,
    #[serde(default)]
    pub prix_unitaire_ttc: Option<f64>,
    pub remise: f64,
    #[serde(default)]
    pub tva: Option<f64>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateFactureRequest {
    pub client_id: i32,
    pub r#type: String,
    pub date_emission: String,
    pub date_echeance: String,
    pub remise_globale: f64,
    pub notes_client: Option<String>,
    pub lignes: Vec<CreateFactureLigneRequest>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdateFactureStatutRequest {
    pub id: i32,
    pub statut: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AddPaiementRequest {
    pub facture_id: i32,
    pub montant: f64,
    pub mode: String,
    pub reference: Option<String>,
    pub date: Option<String>,
    pub notes: Option<String>,
    #[serde(default)]
    pub caisse_session_id: Option<i32>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct FactureFilter {
    pub search: Option<String>,
    pub statut: Option<String>,
    pub impayee: Option<bool>,
    pub page: Option<u32>,
    #[serde(alias = "limit")]
    pub page_size: Option<u32>,
}
