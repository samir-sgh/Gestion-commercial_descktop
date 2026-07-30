use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct StockMouvement {
    pub id: i32,
    pub uuid: String,

    pub produit_id: i32,
    pub produit_nom: Option<String>,
    pub produit_reference: Option<String>,

    pub depot_id: Option<i32>,
    pub depot_nom: Option<String>,
    pub lot_id: Option<i32>,
    pub numero_lot: Option<String>,
    pub numero_serie: Option<String>,
    pub emplacement_id: Option<i32>,
    pub emplacement_code: Option<String>,
    pub emplacement_nom: Option<String>,

    #[serde(rename = "type")]
    pub r#type: String,

    pub quantite: f64,
    pub stock_avant: f64,
    pub stock_apres: f64,

    pub reference_document: Option<String>,
    pub created_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct InventaireSession {
    pub id: i32,
    pub uuid: String,
    pub depot_id: i32,
    pub depot_nom: Option<String>,
    pub user_id: Option<i32>,
    pub statut: String,
    pub notes: Option<String>,
    pub created_at: Option<String>,
    pub validated_at: Option<String>,
    pub lignes_count: i32,
    pub ecarts_count: i32,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct InventaireLigne {
    pub id: i32,
    pub uuid: String,
    pub session_id: i32,
    pub produit_id: i32,
    pub produit_reference: Option<String>,
    pub produit_nom: String,
    pub quantite_systeme: f64,
    pub quantite_comptee: f64,
    pub ecart: f64,
    pub created_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct InventaireDetail {
    pub session: InventaireSession,
    pub lignes: Vec<InventaireLigne>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct StockLot {
    pub id: i32,
    pub uuid: String,
    pub produit_id: i32,
    pub produit_reference: Option<String>,
    pub produit_nom: String,
    pub depot_id: i32,
    pub depot_nom: Option<String>,
    pub emplacement_id: Option<i32>,
    pub emplacement_code: Option<String>,
    pub emplacement_nom: Option<String>,
    pub numero_lot: Option<String>,
    pub numero_serie: Option<String>,
    pub quantite: f64,
    pub date_expiration: Option<String>,
    pub statut: String,
    pub notes: Option<String>,
    pub created_at: Option<String>,
}
