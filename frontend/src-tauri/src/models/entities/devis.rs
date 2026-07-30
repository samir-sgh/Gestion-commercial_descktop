use serde::{Deserialize, Serialize};

use super::client::Client;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LigneDevis {
    pub id: i32,

    pub uuid: String,

    pub produit_id: Option<i32>,

    pub description: String,

    pub quantite: f64,

    pub prix_unitaire_ht: f64,

    pub remise: f64,

    pub total_ht: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Devis {
    pub id: i32,

    pub uuid: String,

    pub numero: String,

    pub client_id: i32,

    pub date_emission: Option<String>,

    pub date_validite: Option<String>,

    pub statut: String,

    pub remise_globale: f64,

    pub total_ht: f64,

    pub total_tva: f64,

    pub total_ttc: f64,

    pub notes_client: Option<String>,

    pub created_at: Option<String>,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub client: Option<Client>,

    pub lignes: Vec<LigneDevis>,
}
