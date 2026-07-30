use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Marque {
    pub id: i32,
    pub uuid: String,
    pub nom: String,
    pub logo: Option<String>,
    pub actif: bool,
    pub created_at: Option<String>,
}
