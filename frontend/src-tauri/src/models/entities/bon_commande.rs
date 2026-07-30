#![allow(dead_code)]

use serde::{Deserialize, Serialize};

use super::fournisseur::Fournisseur;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LigneBonCommande {
    pub id: i32,
    pub uuid: String,
    pub produit_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub produit_nom: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub produit_reference: Option<String>,
    pub description: String,
    pub quantite: f64,
    pub quantite_recue: f64,
    pub quantite_restante: f64,
    pub prix_unitaire_ht: f64,
    pub remise: f64,
    pub total_ht: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct BonCommande {
    pub id: i32,
    pub uuid: String,
    pub numero: String,
    pub fournisseur_id: i32,
    pub date_emission: Option<String>,
    pub date_livraison_prevue: Option<String>,
    pub statut: String,
    pub total_ht: f64,
    pub total_tva: f64,
    pub total_ttc: f64,
    pub notes: Option<String>,
    pub created_at: Option<String>,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub fournisseur: Option<Fournisseur>,

    #[serde(skip_serializing_if = "Option::is_none")]
    pub article_principal: Option<String>,

    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub lignes: Vec<LigneBonCommande>,
}
