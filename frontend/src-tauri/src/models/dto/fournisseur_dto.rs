#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateFournisseurRequest {
    pub nom: String,
    pub email: Option<String>,
    pub telephone: Option<String>,
    pub adresse: Option<String>,
    pub ville: Option<String>,
    pub r#type: String,
    pub ice: Option<String>,
    pub rc: Option<String>,
    pub delai_livraison: Option<i32>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdateFournisseurRequest {
    pub id: i32,
    pub nom: String,
    pub email: Option<String>,
    pub telephone: Option<String>,
    pub adresse: Option<String>,
    pub ville: Option<String>,
    pub r#type: String,
    pub ice: Option<String>,
    pub rc: Option<String>,
    pub delai_livraison: Option<i32>,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct FournisseurFilter {
    pub search: Option<String>,
    pub actif: Option<bool>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}
