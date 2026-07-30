#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateClientRequest {
    pub r#type: Option<String>,
    #[serde(default)]
    pub exclude_id: Option<i32>,
    pub nom: String,
    pub prenom: Option<String>,
    pub email: Option<String>,
    pub telephone: Option<String>,
    pub adresse: Option<String>,
    pub ville: Option<String>,
    pub ice: Option<String>,
    pub code_postal: Option<String>,
    pub pays: Option<String>,
    pub if_fiscal: Option<String>,
    pub rc: Option<String>,
    pub notes: Option<String>,
    pub limite_credit: Option<f64>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdateClientRequest {
    pub r#type: Option<String>,
    #[serde(default)]
    pub exclude_id: Option<i32>,
    pub nom: String,
    pub prenom: Option<String>,
    pub email: Option<String>,
    pub telephone: Option<String>,
    pub adresse: Option<String>,
    pub ville: Option<String>,
    pub ice: Option<String>,
    pub code_postal: Option<String>,
    pub pays: Option<String>,
    pub if_fiscal: Option<String>,
    pub rc: Option<String>,
    pub notes: Option<String>,
    pub limite_credit: Option<f64>,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct ClientFilter {
    pub search: Option<String>,
    pub r#type: Option<String>,
    pub actif: Option<bool>,
    pub page: Option<u32>,
    pub limit: Option<u32>,
}
