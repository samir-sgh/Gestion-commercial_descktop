#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Paiement {
    pub id: i32,

    pub uuid: String,

    pub numero_recu: String,

    pub facture_id: i32,

    pub montant: f64,

    pub mode: String,

    pub reference: Option<String>,

    pub date: Option<String>,

    pub notes: Option<String>,
}
