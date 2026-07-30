use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Produit {
    pub id: i32,
    pub uuid: String,
    pub nom: String,
    pub reference: String,
    pub description: Option<String>,

    pub categorie_id: Option<i32>,
    pub categorie_nom: Option<String>,

    pub marque_id: Option<i32>,
    pub marque_nom: Option<String>,

    pub unite_id: Option<i32>,
    pub unite_nom: Option<String>,
    pub unite_abreviation: Option<String>,

    pub depot_id: Option<i32>,
    pub depot_nom: Option<String>,

    pub tva: f64,
    pub prix_achat: f64,
    pub prix_vente: f64,
    pub prix_gros: f64,

    pub quantite: f64,
    pub seuil_min: f64,

    pub code_barre: Option<String>,
    pub actif: bool,
    pub created_at: Option<String>,

    pub image_principale: Option<String>,
    pub promotion_active: Option<Promotion>,
    pub fournisseurs: Vec<ProduitFournisseur>,
    pub images: Vec<ProduitImage>,
    pub promotions: Vec<Promotion>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ProduitImage {
    pub id: i32,
    pub uuid: String,
    pub produit_id: i32,
    pub image_path: String,
    pub ordre: i32,
    pub is_principal: bool,
    pub created_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Promotion {
    pub id: i32,
    pub uuid: String,
    pub produit_id: i32,
    pub nom: String,
    pub prix: f64,
    pub pourcentage: f64,
    pub date_debut: Option<String>,
    pub date_fin: Option<String>,
    pub active: bool,
    pub created_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ProduitFournisseur {
    pub id: i32,
    pub uuid: String,
    pub produit_id: i32,
    pub fournisseur_id: i32,
    pub fournisseur_nom: Option<String>,
    pub reference_fournisseur: Option<String>,
    pub prix_achat: f64,
    pub delai_livraison: Option<i32>,
    pub is_default: bool,
    pub actif: bool,
    pub created_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ProduitListItem {
    pub id: i32,
    pub uuid: String,
    pub nom: String,
    pub reference: String,

    pub categorie_id: Option<i32>,
    pub categorie_nom: Option<String>,

    pub marque_id: Option<i32>,
    pub marque_nom: Option<String>,

    pub unite_id: Option<i32>,
    pub unite_nom: Option<String>,
    pub unite_abreviation: Option<String>,

    pub depot_id: Option<i32>,
    pub depot_nom: Option<String>,

    pub prix_achat: f64,
    pub prix_vente: f64,
    pub prix_gros: f64,
    pub tva: f64,

    pub quantite: f64,
    pub seuil_min: f64,

    pub code_barre: Option<String>,
    pub image_principale: Option<String>,

    pub prix_promotionnel: Option<f64>,
    pub en_promotion: bool,

    pub actif: bool,
    pub created_at: Option<String>,
}
