#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateCategorieRequest {
    pub nom: String,
    pub description: Option<String>,
    pub parent_id: Option<i32>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdateCategorieRequest {
    pub id: i32,
    pub nom: String,
    pub description: Option<String>,
    pub parent_id: Option<i32>,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct CategorieFilter {
    pub search: Option<String>,
    pub parent_id: Option<i32>,
    pub actif: Option<bool>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateMarqueRequest {
    pub nom: String,
    pub logo: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdateMarqueRequest {
    pub id: i32,
    pub nom: String,
    pub logo: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct MarqueFilter {
    pub search: Option<String>,
    pub actif: Option<bool>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateUniteRequest {
    pub nom: String,
    pub abreviation: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdateUniteRequest {
    pub id: i32,
    pub nom: String,
    pub abreviation: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct UniteFilter {
    pub search: Option<String>,
    pub actif: Option<bool>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct CreateDepotRequest {
    pub nom: String,
    pub adresse: Option<String>,
    pub telephone: Option<String>,
    pub responsable: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct UpdateDepotRequest {
    pub id: i32,
    pub nom: String,
    pub adresse: Option<String>,
    pub telephone: Option<String>,
    pub responsable: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize, Default)]
pub struct DepotFilter {
    pub search: Option<String>,
    pub actif: Option<bool>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct CreateDepotEmplacementRequest {
    pub depot_id: i32,
    pub parent_id: Option<i32>,
    pub code: String,
    pub nom: String,
    pub r#type: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct UpdateDepotEmplacementRequest {
    pub id: i32,
    pub depot_id: i32,
    pub parent_id: Option<i32>,
    pub code: String,
    pub nom: String,
    pub r#type: Option<String>,
    pub actif: bool,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize, Default)]
pub struct DepotEmplacementFilter {
    pub depot_id: Option<i32>,
    pub search: Option<String>,
    pub actif: Option<bool>,
}
