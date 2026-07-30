#![allow(dead_code)]

use serde::{Deserialize, Serialize};

use super::fournisseur::Fournisseur;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LigneBonReception {
    pub id: i32,
    pub uuid: String,
    pub bon_commande_ligne_id: Option<i32>,
    pub produit_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub produit_nom: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub produit_reference: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub depot_id: Option<i32>,
    pub description: String,
    pub quantite_attendue: f64,
    pub quantite_recue: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BonReception {
    pub id: i32,
    pub uuid: String,
    pub numero: String,
    pub bon_commande_id: Option<i32>,
    pub fournisseur_id: i32,
    pub date: Option<String>,
    pub statut: String,
    pub notes: Option<String>,
    pub created_at: Option<String>,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub fournisseur: Option<Fournisseur>,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub bon_commande_origine: Option<serde_json::Value>,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub article_principal: Option<String>,

    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub lignes: Vec<LigneBonReception>,
}
