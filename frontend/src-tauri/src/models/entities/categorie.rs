use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Categorie {
    pub id: i32,
    pub uuid: String,
    pub nom: String,
    pub description: Option<String>,

    pub parent_id: Option<i32>,
    pub parent_nom: Option<String>,

    pub actif: bool,
    pub created_at: Option<String>,
}
