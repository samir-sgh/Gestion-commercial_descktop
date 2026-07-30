#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateBonCommandeLigneRequest {
    pub produit_id: Option<i32>,
    pub description: String,
    pub quantite: f64,
    pub prix_unitaire_ht: f64,
    #[serde(default)]
    pub remise: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateBonCommandeRequest {
    pub fournisseur_id: i32,
    pub date_emission: String,
    pub date_livraison_prevue: String,
    pub notes: Option<String>,
    pub lignes: Vec<CreateBonCommandeLigneRequest>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BonCommandeFilter {
    pub search: Option<String>,
    pub statut: Option<String>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}
