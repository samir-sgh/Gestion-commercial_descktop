use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Depot {
    pub id: i32,
    pub uuid: String,
    pub nom: String,
    pub adresse: Option<String>,
    pub telephone: Option<String>,
    pub responsable: Option<String>,
    pub actif: bool,
    pub created_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct DepotEmplacement {
    pub id: i32,
    pub uuid: String,
    pub depot_id: i32,
    pub depot_nom: Option<String>,
    pub parent_id: Option<i32>,
    pub parent_code: Option<String>,
    pub code: String,
    pub nom: String,
    pub r#type: String,
    pub actif: bool,
    pub created_at: Option<String>,
}
