#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateBonReceptionLigneRequest {
    pub bon_commande_ligne_id: Option<i32>,
    pub produit_id: Option<i32>,
    #[serde(default)]
    pub depot_id: Option<i32>,
    #[serde(default)]
    pub quantite_attendue: f64,
    pub description: String,
    pub quantite_recue: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateBonReceptionRequest {
    pub bon_commande_id: Option<i32>,
    pub fournisseur_id: i32,
    pub date: String,
    pub notes: Option<String>,
    pub lignes: Vec<CreateBonReceptionLigneRequest>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BonReceptionFilter {
    pub search: Option<String>,
    pub fournisseur_id: Option<i32>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}
