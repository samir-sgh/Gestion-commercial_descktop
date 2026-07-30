use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Fournisseur {
    pub id: i32,
    pub uuid: String,

    pub nom: String,

    pub email: Option<String>,
    pub telephone: Option<String>,

    pub adresse: Option<String>,
    pub ville: Option<String>,

    pub r#type: String,

    pub ice: Option<String>,
    pub rc: Option<String>,

    pub delai_livraison: Option<i32>,

    pub actif: bool,

    pub created_at: Option<String>,
}
