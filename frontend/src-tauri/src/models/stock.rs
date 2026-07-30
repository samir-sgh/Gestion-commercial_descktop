#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct StockFilter {
    pub search: Option<String>,
    pub depot_id: Option<i32>,
    pub alerte: Option<bool>,
    pub rupture: Option<bool>,
    pub actif: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StockOverviewItem {
    pub id: i32,
    pub produit_id: i32,
    pub reference: String,
    pub nom: String,

    pub depot_id: Option<i32>,
    pub depot_nom: Option<String>,
    pub emplacement_id: Option<i32>,
    pub emplacement_code: Option<String>,
    pub emplacement_nom: Option<String>,

    pub unite_nom: Option<String>,
    pub unite_abreviation: Option<String>,

    pub quantite: f64,
    pub quantite_reservee: f64,
    pub disponible: f64,

    pub prix_achat: f64,
    pub cmup: f64,
    pub valeur_stock: f64,

    pub seuil_min: f64,
    pub alerte: bool,
    pub rupture: bool,

    pub actif: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StockSummary {
    pub total_produits: i64,
    pub total_quantite: f64,
    pub total_valeur: f64,
    pub nb_alertes: i64,
    pub nb_ruptures: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StockOverviewResponse {
    pub data: Vec<StockOverviewItem>,
    pub summary: StockSummary,
}
