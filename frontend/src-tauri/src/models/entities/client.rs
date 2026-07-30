use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Client {
    pub id: i32,
    pub uuid: String,
    pub nom: String,
    pub prenom: Option<String>,
    pub email: Option<String>,
    pub telephone: Option<String>,
    pub adresse: Option<String>,
    pub ville: Option<String>,
    pub ice: Option<String>,
    pub r#type: String,
    pub actif: bool,
    pub created_at: Option<String>,
    pub code_postal: Option<String>,
    pub pays: Option<String>,
    pub if_fiscal: Option<String>,
    pub rc: Option<String>,
    pub notes: Option<String>,
    pub limite_credit: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ClientNote {
    pub id: i32,
    pub uuid: String,
    pub client_id: i32,
    pub contenu: String,
    pub user_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_nom: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_prenom: Option<String>,
    pub created_at: Option<String>,
}
