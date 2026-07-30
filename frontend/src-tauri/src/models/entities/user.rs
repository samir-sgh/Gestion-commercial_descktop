use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct User {
    pub id: i32,
    pub uuid: String,
    pub nom: String,
    pub prenom: String,
    pub email: String,
    pub role: String,
    pub actif: bool,
    pub created_at: Option<String>,
}
