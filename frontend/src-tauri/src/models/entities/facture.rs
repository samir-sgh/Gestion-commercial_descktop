#![allow(dead_code)]

use serde::{Deserialize, Serialize};

use super::client::Client;
use super::paiement::Paiement;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LigneFacture {
    pub id: i32,

    pub uuid: String,

    pub produit_id: Option<i32>,

    pub description: String,

    pub quantite: f64,

    pub prix_unitaire_ht: f64,

    pub remise: f64,

    pub tva: f64,

    pub total_ht: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Facture {
    pub id: i32,

    pub uuid: String,

    pub numero: String,

    pub devis_id: Option<i32>,

    pub client_id: i32,

    pub r#type: String,

    pub date_emission: Option<String>,

    pub date_echeance: Option<String>,

    pub statut: String,

    pub remise_globale: f64,

    pub total_ht: f64,

    pub total_tva: f64,

    pub total_ttc: f64,

    pub montant_paye: f64,

    pub solde_restant: f64,

    pub notes_client: Option<String>,

    pub created_at: Option<String>,

    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub lignes: Vec<LigneFacture>,

    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub paiements: Vec<Paiement>,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub client: Option<Client>,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub devis_source: Option<serde_json::Value>,
}
