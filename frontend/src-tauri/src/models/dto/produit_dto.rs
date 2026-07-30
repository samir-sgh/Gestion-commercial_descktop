#![allow(dead_code)]

use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateProduitRequest {
    pub nom: String,
    pub reference: String,
    pub description: Option<String>,

    pub categorie_id: Option<i32>,
    pub marque_id: Option<i32>,
    pub unite_id: Option<i32>,
    pub depot_id: Option<i32>,

    pub tva: f64,
    pub prix_achat: f64,
    pub prix_vente: f64,
    pub prix_gros: f64,

    pub quantite: f64,
    pub seuil_min: f64,

    pub code_barre: Option<String>,

    #[serde(default)]
    pub images: Vec<CreateProduitImageRequest>,

    #[serde(default)]
    pub fournisseurs: Vec<CreateProduitFournisseurRequest>,

    pub promotion: Option<CreatePromotionRequest>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdateProduitRequest {
    pub id: i32,
    pub nom: String,
    pub reference: String,
    pub description: Option<String>,

    pub categorie_id: Option<i32>,
    pub marque_id: Option<i32>,
    pub unite_id: Option<i32>,
    pub depot_id: Option<i32>,

    pub tva: f64,
    pub prix_achat: f64,
    pub prix_vente: f64,
    pub prix_gros: f64,

    pub quantite: f64,
    pub seuil_min: f64,

    pub code_barre: Option<String>,

    #[serde(default)]
    pub images: Vec<CreateProduitImageRequest>,

    #[serde(default)]
    pub fournisseurs: Vec<CreateProduitFournisseurRequest>,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct ProduitFilter {
    pub search: Option<String>,

    pub categorie_id: Option<i32>,
    pub marque_id: Option<i32>,
    pub unite_id: Option<i32>,
    pub depot_id: Option<i32>,

    pub actif: Option<bool>,
    pub en_promotion: Option<bool>,
    pub stock_faible: Option<bool>,
    pub rupture_stock: Option<bool>,

    pub prix_min: Option<f64>,
    pub prix_max: Option<f64>,

    pub page: Option<u32>,
    pub page_size: Option<u32>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateProduitImageRequest {
    pub image_path: String,
    pub ordre: Option<i32>,
    pub is_principal: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdateProduitImageRequest {
    pub id: i32,
    pub image_path: String,
    pub ordre: i32,
    pub is_principal: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreatePromotionRequest {
    pub nom: String,
    pub prix: Option<f64>,
    pub pourcentage: Option<f64>,
    pub date_debut: Option<String>,
    pub date_fin: Option<String>,
    pub active: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdatePromotionRequest {
    pub id: i32,
    pub nom: String,
    pub prix: Option<f64>,
    pub pourcentage: Option<f64>,
    pub date_debut: Option<String>,
    pub date_fin: Option<String>,
    pub active: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CreateProduitFournisseurRequest {
    pub fournisseur_id: i32,
    pub reference_fournisseur: Option<String>,
    pub prix_achat: Option<f64>,
    pub delai_livraison: Option<i32>,
    pub is_default: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdateProduitFournisseurRequest {
    pub id: i32,
    pub fournisseur_id: i32,
    pub reference_fournisseur: Option<String>,
    pub prix_achat: f64,
    pub delai_livraison: Option<i32>,
    pub is_default: bool,
    pub actif: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct CopyProduitImageRequest {
    pub source_path: String,
    pub reference: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AddProduitImageRequest {
    pub produit_id: i32,
    pub source_path: String,
    pub ordre: Option<i32>,
    pub is_principal: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SetProduitImagePrincipaleRequest {
    pub produit_id: i32,
    pub image_id: i32,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct DeleteProduitImageRequest {
    pub produit_id: i32,
    pub image_id: i32,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GenerateBarcodeRequest {
    pub reference: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AssignProduitFournisseurRequest {
    pub produit_id: i32,
    pub fournisseur_id: i32,
    pub reference_fournisseur: Option<String>,
    pub prix_achat: Option<f64>,
    pub delai_livraison: Option<i32>,
    pub is_default: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct RemoveProduitFournisseurRequest {
    pub produit_id: i32,
    pub fournisseur_id: i32,
}
