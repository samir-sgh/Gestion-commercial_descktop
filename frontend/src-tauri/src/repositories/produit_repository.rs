#![allow(dead_code)]

use rusqlite::{params, Connection, OptionalExtension, Transaction};

use crate::models::{
    CreateProduitFournisseurRequest, CreateProduitImageRequest, CreateProduitRequest,
    CreatePromotionRequest, Produit, ProduitFilter, ProduitFournisseur, ProduitImage,
    ProduitListItem, Promotion, UpdateProduitRequest,
};

use crate::utils::{generate_uuid, now};

use super::base_repository::{Page, Repository};

pub struct ProduitRepository<'a> {
    conn: &'a Connection,
}

impl<'a> ProduitRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn clean_optional(value: &Option<String>) -> Option<String> {
        value
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_string)
    }

    fn price_changed(old_value: f64, new_value: f64) -> bool {
        (old_value - new_value).abs() > 0.0001
    }

    fn insert_price_history(
        tx: &Transaction<'_>,
        old_product: &Produit,
        data: &UpdateProduitRequest,
    ) -> Result<(), String> {
        let changed = Self::price_changed(old_product.prix_achat, data.prix_achat)
            || Self::price_changed(old_product.prix_vente, data.prix_vente)
            || Self::price_changed(old_product.prix_gros, data.prix_gros)
            || Self::price_changed(old_product.tva, data.tva);

        if !changed {
            return Ok(());
        }

        tx.execute(
            "
            INSERT INTO produit_price_history (
                uuid, produit_id,
                prix_achat_old, prix_achat_new,
                prix_vente_old, prix_vente_new,
                prix_gros_old, prix_gros_new,
                tva_old, tva_new,
                created_at
            )
            VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
            ",
            params![
                generate_uuid(),
                data.id,
                old_product.prix_achat,
                data.prix_achat,
                old_product.prix_vente,
                data.prix_vente,
                old_product.prix_gros,
                data.prix_gros,
                old_product.tva,
                data.tva,
                now(),
            ],
        )
        .map_err(|e| e.to_string())?;

        Ok(())
    }

    pub fn price_history(&self, produit_id: i32) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT id, uuid, produit_id,
                       prix_achat_old, prix_achat_new,
                       prix_vente_old, prix_vente_new,
                       prix_gros_old, prix_gros_new,
                       tva_old, tva_new, created_at
                FROM produit_price_history
                WHERE produit_id = ?1
                ORDER BY id DESC
                LIMIT 100
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![produit_id], |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i32>(0)?,
                    "uuid": row.get::<_, String>(1)?,
                    "produit_id": row.get::<_, i32>(2)?,
                    "prix_achat_old": row.get::<_, f64>(3)?,
                    "prix_achat_new": row.get::<_, f64>(4)?,
                    "prix_vente_old": row.get::<_, f64>(5)?,
                    "prix_vente_new": row.get::<_, f64>(6)?,
                    "prix_gros_old": row.get::<_, f64>(7)?,
                    "prix_gros_new": row.get::<_, f64>(8)?,
                    "tva_old": row.get::<_, f64>(9)?,
                    "tva_new": row.get::<_, f64>(10)?,
                    "created_at": row.get::<_, Option<String>>(11)?,
                }))
            })
            .map_err(|e| e.to_string())?;

        let mut history = Vec::new();
        for row in rows {
            history.push(row.map_err(|e| e.to_string())?);
        }

        Ok(history)
    }

    fn map_list_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<ProduitListItem> {
        Ok(ProduitListItem {
            id: row.get(0)?,
            uuid: row.get(1)?,
            nom: row.get(2)?,
            reference: row.get(3)?,

            categorie_id: row.get(4)?,
            categorie_nom: row.get(5)?,

            marque_id: row.get(6)?,
            marque_nom: row.get(7)?,

            unite_id: row.get(8)?,
            unite_nom: row.get(9)?,
            unite_abreviation: row.get(10)?,

            depot_id: row.get(11)?,
            depot_nom: row.get(12)?,

            prix_achat: row.get(13)?,
            prix_vente: row.get(14)?,
            prix_gros: row.get(15)?,
            tva: row.get(16)?,

            quantite: row.get(17)?,
            seuil_min: row.get(18)?,

            code_barre: row.get(19)?,
            image_principale: row.get(20)?,

            prix_promotionnel: row.get(21)?,
            en_promotion: row.get::<_, i32>(22)? == 1,

            actif: row.get::<_, i32>(23)? == 1,
            created_at: row.get(24)?,
        })
    }

    fn map_produit_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Produit> {
        Ok(Produit {
            id: row.get(0)?,
            uuid: row.get(1)?,
            nom: row.get(2)?,
            reference: row.get(3)?,
            description: row.get(4)?,

            categorie_id: row.get(5)?,
            categorie_nom: row.get(6)?,

            marque_id: row.get(7)?,
            marque_nom: row.get(8)?,

            unite_id: row.get(9)?,
            unite_nom: row.get(10)?,
            unite_abreviation: row.get(11)?,

            depot_id: row.get(12)?,
            depot_nom: row.get(13)?,

            tva: row.get(14)?,
            prix_achat: row.get(15)?,
            prix_vente: row.get(16)?,
            prix_gros: row.get(17)?,

            quantite: row.get(18)?,
            seuil_min: row.get(19)?,

            code_barre: row.get(20)?,
            actif: row.get::<_, i32>(21)? == 1,
            created_at: row.get(22)?,

            image_principale: None,
            promotion_active: None,
            fournisseurs: Vec::new(),
            images: Vec::new(),
            promotions: Vec::new(),
        })
    }

    pub fn exists_reference(
        &self,
        reference: &str,
        exclude_id: Option<i32>,
    ) -> Result<bool, String> {
        let reference = reference.trim();

        if reference.is_empty() {
            return Ok(false);
        }

        let count: i64 = match exclude_id {
            Some(id) => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM produits
                    WHERE LOWER(TRIM(reference)) = LOWER(TRIM(?1))
                      AND id != ?2
                      AND deleted_at IS NULL
                    ",
                    params![reference, id],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,

            None => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM produits
                    WHERE LOWER(TRIM(reference)) = LOWER(TRIM(?1))
                      AND deleted_at IS NULL
                    ",
                    params![reference],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,
        };

        Ok(count > 0)
    }

    pub fn exists_barcode(
        &self,
        code_barre: &str,
        exclude_id: Option<i32>,
    ) -> Result<bool, String> {
        let code_barre = code_barre.trim();

        if code_barre.is_empty() {
            return Ok(false);
        }

        let count: i64 = match exclude_id {
            Some(id) => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM produits
                    WHERE TRIM(code_barre) = TRIM(?1)
                      AND id != ?2
                      AND deleted_at IS NULL
                    ",
                    params![code_barre, id],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,

            None => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM produits
                    WHERE TRIM(code_barre) = TRIM(?1)
                      AND deleted_at IS NULL
                    ",
                    params![code_barre],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,
        };

        Ok(count > 0)
    }

    pub fn category_exists(&self, id: i32) -> Result<bool, String> {
        self.reference_exists("categories", id)
    }

    pub fn brand_exists(&self, id: i32) -> Result<bool, String> {
        self.reference_exists("marques", id)
    }

    pub fn unit_exists(&self, id: i32) -> Result<bool, String> {
        self.reference_exists("unites", id)
    }

    pub fn depot_exists(&self, id: i32) -> Result<bool, String> {
        self.reference_exists("depots", id)
    }

    pub fn supplier_exists(&self, id: i32) -> Result<bool, String> {
        self.reference_exists("fournisseurs", id)
    }

    fn reference_exists(&self, table: &str, id: i32) -> Result<bool, String> {
        let allowed_tables = ["categories", "marques", "unites", "depots", "fournisseurs"];

        if !allowed_tables.contains(&table) {
            return Err("Table de référence invalide".to_string());
        }

        let sql = format!(
            "
            SELECT COUNT(*)
            FROM {table}
            WHERE id = ?1
              AND actif = 1
              AND deleted_at IS NULL
            "
        );

        let count: i64 = self
            .conn
            .query_row(&sql, params![id], |row| row.get(0))
            .map_err(|e| e.to_string())?;

        Ok(count > 0)
    }

    pub fn find_all_list(&self) -> Result<Vec<ProduitListItem>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    p.id,
                    p.uuid,
                    p.nom,
                    p.reference,

                    p.categorie_id,
                    c.nom AS categorie_nom,

                    p.marque_id,
                    m.nom AS marque_nom,

                    p.unite_id,
                    u.nom AS unite_nom,
                    u.abreviation AS unite_abreviation,

                    p.depot_id,
                    d.nom AS depot_nom,

                    p.prix_achat,
                    p.prix_vente,
                    p.prix_gros,
                    p.tva,

                    COALESCE(
                        (
                            SELECT SUM(sa.quantite)
                            FROM stock_actuel sa
                            WHERE sa.produit_id = p.id
                        ),
                        p.quantite,
                        0
                    ) AS quantite,

                    p.seuil_min,
                    p.code_barre,

                    (
                        SELECT pi.image_path
                        FROM produit_images pi
                        WHERE pi.produit_id = p.id
                        ORDER BY
                            pi.is_principal DESC,
                            pi.ordre ASC,
                            pi.id ASC
                        LIMIT 1
                    ) AS image_principale,

                    (
                        SELECT
                            CASE
                                WHEN pr.prix > 0 THEN pr.prix
                                WHEN pr.pourcentage > 0
                                    THEN p.prix_vente
                                        - (
                                            p.prix_vente
                                            * pr.pourcentage
                                            / 100.0
                                        )
                                ELSE NULL
                            END
                        FROM promotions pr
                        WHERE pr.produit_id = p.id
                          AND pr.active = 1
                          AND (
                              pr.date_debut IS NULL
                              OR pr.date_debut = ''
                              OR DATE(pr.date_debut) <= DATE('now')
                          )
                          AND (
                              pr.date_fin IS NULL
                              OR pr.date_fin = ''
                              OR DATE(pr.date_fin) >= DATE('now')
                          )
                        ORDER BY pr.id DESC
                        LIMIT 1
                    ) AS prix_promotionnel,

                    CASE
                        WHEN EXISTS (
                            SELECT 1
                            FROM promotions pr
                            WHERE pr.produit_id = p.id
                              AND pr.active = 1
                              AND (
                                  pr.date_debut IS NULL
                                  OR pr.date_debut = ''
                                  OR DATE(pr.date_debut) <= DATE('now')
                              )
                              AND (
                                  pr.date_fin IS NULL
                                  OR pr.date_fin = ''
                                  OR DATE(pr.date_fin) >= DATE('now')
                              )
                        )
                        THEN 1
                        ELSE 0
                    END AS en_promotion,

                    p.actif,
                    p.created_at

                FROM produits p

                LEFT JOIN categories c
                    ON c.id = p.categorie_id

                LEFT JOIN marques m
                    ON m.id = p.marque_id

                LEFT JOIN unites u
                    ON u.id = p.unite_id

                LEFT JOIN depots d
                    ON d.id = p.depot_id

                WHERE p.deleted_at IS NULL

                ORDER BY p.id DESC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_list_row)
            .map_err(|e| e.to_string())?;

        let mut produits = Vec::new();

        for row in rows {
            produits.push(row.map_err(|e| e.to_string())?);
        }

        Ok(produits)
    }

    pub fn search(&self, filter: &ProduitFilter) -> Result<Page<ProduitListItem>, String> {
        let produits = self.find_all_list()?;

        let search = filter.search.as_deref().unwrap_or("").trim().to_lowercase();

        let filtered: Vec<ProduitListItem> = produits
            .into_iter()
            .filter(|produit| {
                let matches_search = search.is_empty()
                    || produit.nom.to_lowercase().contains(&search)
                    || produit.reference.to_lowercase().contains(&search)
                    || produit
                        .code_barre
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || produit
                        .categorie_nom
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || produit
                        .marque_nom
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search);

                let matches_category = match filter.categorie_id {
                    Some(id) => produit.categorie_id == Some(id),
                    None => true,
                };

                let matches_brand = match filter.marque_id {
                    Some(id) => produit.marque_id == Some(id),
                    None => true,
                };

                let matches_unit = match filter.unite_id {
                    Some(id) => produit.unite_id == Some(id),
                    None => true,
                };

                let matches_depot = match filter.depot_id {
                    Some(id) => produit.depot_id == Some(id),
                    None => true,
                };

                let matches_active = match filter.actif {
                    Some(value) => produit.actif == value,
                    None => true,
                };

                let matches_promotion = match filter.en_promotion {
                    Some(value) => produit.en_promotion == value,
                    None => true,
                };

                let matches_low_stock = match filter.stock_faible {
                    Some(true) => produit.quantite > 0.0 && produit.quantite <= produit.seuil_min,
                    _ => true,
                };

                let matches_out_of_stock = match filter.rupture_stock {
                    Some(true) => produit.quantite <= 0.0,
                    _ => true,
                };

                let matches_min_price = match filter.prix_min {
                    Some(value) => produit.prix_vente >= value,
                    None => true,
                };

                let matches_max_price = match filter.prix_max {
                    Some(value) => produit.prix_vente <= value,
                    None => true,
                };

                matches_search
                    && matches_category
                    && matches_brand
                    && matches_unit
                    && matches_depot
                    && matches_active
                    && matches_promotion
                    && matches_low_stock
                    && matches_out_of_stock
                    && matches_min_price
                    && matches_max_price
            })
            .collect();

        let total = filtered.len() as i32;
        let page = filter.page.unwrap_or(1).max(1);
        let page_size = filter.page_size.unwrap_or(20).max(1);

        let start = ((page - 1) * page_size) as usize;
        let end = (start + page_size as usize).min(filtered.len());

        let data = if start >= filtered.len() {
            Vec::new()
        } else {
            filtered[start..end].to_vec()
        };

        Ok(Page {
            data,
            total,
            page,
            page_size,
        })
    }
}

impl<'a> ProduitRepository<'a> {
    pub fn find_by_id(&self, id: i32) -> Result<Option<Produit>, String> {
        let produit = self
            .conn
            .query_row(
                "
                SELECT
                    p.id,
                    p.uuid,
                    p.nom,
                    p.reference,
                    p.description,

                    p.categorie_id,
                    c.nom AS categorie_nom,

                    p.marque_id,
                    m.nom AS marque_nom,

                    p.unite_id,
                    u.nom AS unite_nom,
                    u.abreviation AS unite_abreviation,

                    p.depot_id,
                    d.nom AS depot_nom,

                    p.tva,
                    p.prix_achat,
                    p.prix_vente,
                    p.prix_gros,

                    COALESCE(
                        (
                            SELECT SUM(sa.quantite)
                            FROM stock_actuel sa
                            WHERE sa.produit_id = p.id
                        ),
                        p.quantite,
                        0
                    ) AS quantite,

                    p.seuil_min,
                    p.code_barre,
                    p.actif,
                    p.created_at

                FROM produits p

                LEFT JOIN categories c
                    ON c.id = p.categorie_id

                LEFT JOIN marques m
                    ON m.id = p.marque_id

                LEFT JOIN unites u
                    ON u.id = p.unite_id

                LEFT JOIN depots d
                    ON d.id = p.depot_id

                WHERE p.id = ?1
                  AND p.deleted_at IS NULL

                LIMIT 1
                ",
                params![id],
                Self::map_produit_row,
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let Some(mut produit) = produit else {
            return Ok(None);
        };

        produit.images = self.load_images(produit.id)?;
        produit.promotions = self.load_promotions(produit.id)?;
        produit.fournisseurs = self.load_fournisseurs(produit.id)?;

        produit.image_principale = produit
            .images
            .iter()
            .find(|image| image.is_principal)
            .or_else(|| produit.images.first())
            .map(|image| image.image_path.clone());

        produit.promotion_active = self.find_active_promotion(produit.id)?;

        Ok(Some(produit))
    }

    pub fn load_images(&self, produit_id: i32) -> Result<Vec<ProduitImage>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    id,
                    uuid,
                    produit_id,
                    image_path,
                    ordre,
                    is_principal,
                    created_at
                FROM produit_images
                WHERE produit_id = ?1
                ORDER BY
                    is_principal DESC,
                    ordre ASC,
                    id ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![produit_id], |row| {
                Ok(ProduitImage {
                    id: row.get(0)?,
                    uuid: row.get(1)?,
                    produit_id: row.get(2)?,
                    image_path: row.get(3)?,
                    ordre: row.get(4)?,
                    is_principal: row.get::<_, i32>(5)? == 1,
                    created_at: row.get(6)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut images = Vec::new();

        for row in rows {
            images.push(row.map_err(|e| e.to_string())?);
        }

        Ok(images)
    }

    pub fn load_promotions(&self, produit_id: i32) -> Result<Vec<Promotion>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    id,
                    uuid,
                    produit_id,
                    nom,
                    prix,
                    pourcentage,
                    date_debut,
                    date_fin,
                    active,
                    created_at
                FROM promotions
                WHERE produit_id = ?1
                ORDER BY id DESC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![produit_id], |row| {
                Ok(Promotion {
                    id: row.get(0)?,
                    uuid: row.get(1)?,
                    produit_id: row.get(2)?,
                    nom: row.get(3)?,
                    prix: row.get(4)?,
                    pourcentage: row.get(5)?,
                    date_debut: row.get(6)?,
                    date_fin: row.get(7)?,
                    active: row.get::<_, i32>(8)? == 1,
                    created_at: row.get(9)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut promotions = Vec::new();

        for row in rows {
            promotions.push(row.map_err(|e| e.to_string())?);
        }

        Ok(promotions)
    }

    pub fn find_active_promotion(&self, produit_id: i32) -> Result<Option<Promotion>, String> {
        self.conn
            .query_row(
                "
            SELECT
                id,
                uuid,
                produit_id,
                nom,
                prix,
                pourcentage,
                date_debut,
                date_fin,
                active,
                created_at
            FROM promotions
            WHERE produit_id = ?1
              AND active = 1
              AND (
                    date_debut IS NULL
                    OR TRIM(date_debut) = ''
                    OR DATE(date_debut) <= DATE('now', 'localtime')
                  )
              AND (
                    date_fin IS NULL
                    OR TRIM(date_fin) = ''
                    OR DATE(date_fin) >= DATE('now', 'localtime')
                  )
            ORDER BY id DESC
            LIMIT 1
            ",
                params![produit_id],
                |row| {
                    Ok(Promotion {
                        id: row.get(0)?,
                        uuid: row.get(1)?,
                        produit_id: row.get(2)?,
                        nom: row.get(3)?,
                        prix: row.get(4)?,
                        pourcentage: row.get(5)?,
                        date_debut: row.get(6)?,
                        date_fin: row.get(7)?,
                        active: row.get::<_, i32>(8)? == 1,
                        created_at: row.get(9)?,
                    })
                },
            )
            .optional()
            .map_err(|error| error.to_string())
    }

    pub fn load_fournisseurs(&self, produit_id: i32) -> Result<Vec<ProduitFournisseur>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    pf.id,
                    pf.uuid,
                    pf.produit_id,
                    pf.fournisseur_id,
                    f.nom AS fournisseur_nom,
                    pf.reference_fournisseur,
                    pf.prix_achat,
                    pf.delai_livraison,
                    pf.is_default,
                    pf.actif,
                    pf.created_at
                FROM produit_fournisseurs pf

                LEFT JOIN fournisseurs f
                    ON f.id = pf.fournisseur_id

                WHERE pf.produit_id = ?1
                  AND pf.deleted_at IS NULL

                ORDER BY
                    pf.is_default DESC,
                    f.nom ASC,
                    pf.id ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![produit_id], |row| {
                Ok(ProduitFournisseur {
                    id: row.get(0)?,
                    uuid: row.get(1)?,
                    produit_id: row.get(2)?,
                    fournisseur_id: row.get(3)?,
                    fournisseur_nom: row.get(4)?,
                    reference_fournisseur: row.get(5)?,
                    prix_achat: row.get(6)?,
                    delai_livraison: row.get(7)?,
                    is_default: row.get::<_, i32>(8)? == 1,
                    actif: row.get::<_, i32>(9)? == 1,
                    created_at: row.get(10)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut fournisseurs = Vec::new();

        for row in rows {
            fournisseurs.push(row.map_err(|e| e.to_string())?);
        }

        Ok(fournisseurs)
    }

    pub fn toggle_active(&self, id: i32) -> Result<bool, String> {
        let current_status: Option<i32> = self
            .conn
            .query_row(
                "
                SELECT actif
                FROM produits
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let current_status = current_status.ok_or_else(|| "Produit introuvable".to_string())?;

        let new_status = if current_status == 1 { 0 } else { 1 };

        self.conn
            .execute(
                "
                UPDATE produits
                SET actif = ?1
                WHERE id = ?2
                  AND deleted_at IS NULL
                ",
                params![new_status, id],
            )
            .map_err(|e| e.to_string())?;

        Ok(new_status == 1)
    }

    pub fn add_image(
        &self,
        produit_id: i32,
        image: &CreateProduitImageRequest,
    ) -> Result<i32, String> {
        if image.image_path.trim().is_empty() {
            return Err("Le chemin de l'image est obligatoire".to_string());
        }

        if self.find_by_id(produit_id)?.is_none() {
            return Err("Produit introuvable".to_string());
        }

        let is_principal = image.is_principal.unwrap_or(false);

        if is_principal {
            self.conn
                .execute(
                    "
                    UPDATE produit_images
                    SET is_principal = 0
                    WHERE produit_id = ?1
                    ",
                    params![produit_id],
                )
                .map_err(|e| e.to_string())?;
        }

        let ordre = match image.ordre {
            Some(value) if value > 0 => value,
            _ => self
                .conn
                .query_row(
                    "
                        SELECT COALESCE(MAX(ordre), 0) + 1
                        FROM produit_images
                        WHERE produit_id = ?1
                        ",
                    params![produit_id],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,
        };

        let image_count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM produit_images
                WHERE produit_id = ?1
                ",
                params![produit_id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        let should_be_principal = is_principal || image_count == 0;

        self.conn
            .execute(
                "
                INSERT INTO produit_images (
                    uuid,
                    produit_id,
                    image_path,
                    ordre,
                    is_principal,
                    created_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                ",
                params![
                    generate_uuid(),
                    produit_id,
                    image.image_path.trim(),
                    ordre,
                    if should_be_principal { 1 } else { 0 },
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn set_main_image(&self, produit_id: i32, image_id: i32) -> Result<(), String> {
        let image_exists: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM produit_images
                WHERE id = ?1
                  AND produit_id = ?2
                ",
                params![image_id, produit_id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        if image_exists == 0 {
            return Err("Image introuvable".to_string());
        }

        self.conn
            .execute(
                "
                UPDATE produit_images
                SET is_principal = 0
                WHERE produit_id = ?1
                ",
                params![produit_id],
            )
            .map_err(|e| e.to_string())?;

        self.conn
            .execute(
                "
                UPDATE produit_images
                SET is_principal = 1
                WHERE id = ?1
                  AND produit_id = ?2
                ",
                params![image_id, produit_id],
            )
            .map_err(|e| e.to_string())?;

        Ok(())
    }

    pub fn remove_image(&self, produit_id: i32, image_id: i32) -> Result<(), String> {
        let was_principal: Option<i32> = self
            .conn
            .query_row(
                "
                SELECT is_principal
                FROM produit_images
                WHERE id = ?1
                  AND produit_id = ?2
                ",
                params![image_id, produit_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let was_principal = was_principal.ok_or_else(|| "Image introuvable".to_string())?;

        self.conn
            .execute(
                "
                DELETE FROM produit_images
                WHERE id = ?1
                  AND produit_id = ?2
                ",
                params![image_id, produit_id],
            )
            .map_err(|e| e.to_string())?;

        if was_principal == 1 {
            let next_image_id: Option<i32> = self
                .conn
                .query_row(
                    "
                    SELECT id
                    FROM produit_images
                    WHERE produit_id = ?1
                    ORDER BY ordre ASC, id ASC
                    LIMIT 1
                    ",
                    params![produit_id],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|e| e.to_string())?;

            if let Some(next_image_id) = next_image_id {
                self.conn
                    .execute(
                        "
                        UPDATE produit_images
                        SET is_principal = 1
                        WHERE id = ?1
                        ",
                        params![next_image_id],
                    )
                    .map_err(|e| e.to_string())?;
            }
        }

        Ok(())
    }

    pub fn add_promotion(
        &self,
        produit_id: i32,
        promotion: &CreatePromotionRequest,
    ) -> Result<i32, String> {
        if self.find_by_id(produit_id)?.is_none() {
            return Err("Produit introuvable".to_string());
        }

        if promotion.nom.trim().is_empty() {
            return Err("Le nom de la promotion est obligatoire".to_string());
        }

        let prix = promotion.prix.unwrap_or(0.0);
        let pourcentage = promotion.pourcentage.unwrap_or(0.0);

        if prix <= 0.0 && pourcentage <= 0.0 {
            return Err("Veuillez saisir un prix ou un pourcentage promotionnel".to_string());
        }

        if pourcentage < 0.0 || pourcentage > 100.0 {
            return Err("Le pourcentage doit être compris entre 0 et 100".to_string());
        }

        if let (Some(start), Some(end)) = (
            promotion.date_debut.as_deref(),
            promotion.date_fin.as_deref(),
        ) {
            if !start.trim().is_empty() && !end.trim().is_empty() && end < start {
                return Err("La date de fin doit être postérieure à la date de début".to_string());
            }
        }

        let active = promotion.active.unwrap_or(true);

        self.conn
            .execute(
                "
                INSERT INTO promotions (
                    uuid,
                    produit_id,
                    nom,
                    prix,
                    pourcentage,
                    date_debut,
                    date_fin,
                    active,
                    created_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                ",
                params![
                    generate_uuid(),
                    produit_id,
                    promotion.nom.trim(),
                    prix,
                    pourcentage,
                    Self::clean_optional(&promotion.date_debut),
                    Self::clean_optional(&promotion.date_fin),
                    if active { 1 } else { 0 },
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn deactivate_promotions(&self, produit_id: i32) -> Result<(), String> {
        self.conn
            .execute(
                "
                UPDATE promotions
                SET active = 0
                WHERE produit_id = ?1
                ",
                params![produit_id],
            )
            .map_err(|e| e.to_string())?;

        Ok(())
    }

    pub fn assign_supplier(
        &self,
        produit_id: i32,
        supplier: &CreateProduitFournisseurRequest,
    ) -> Result<i32, String> {
        if self.find_by_id(produit_id)?.is_none() {
            return Err("Produit introuvable".to_string());
        }

        if !self.supplier_exists(supplier.fournisseur_id)? {
            return Err("Fournisseur introuvable ou inactif".to_string());
        }

        let relation_exists: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM produit_fournisseurs
                WHERE produit_id = ?1
                  AND fournisseur_id = ?2
                  AND deleted_at IS NULL
                ",
                params![produit_id, supplier.fournisseur_id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        if relation_exists > 0 {
            return Err("Ce fournisseur est déjà associé à ce produit".to_string());
        }

        let is_default = supplier.is_default.unwrap_or(false);

        if is_default {
            self.conn
                .execute(
                    "
                    UPDATE produit_fournisseurs
                    SET is_default = 0
                    WHERE produit_id = ?1
                      AND deleted_at IS NULL
                    ",
                    params![produit_id],
                )
                .map_err(|e| e.to_string())?;
        }

        let supplier_count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM produit_fournisseurs
                WHERE produit_id = ?1
                  AND deleted_at IS NULL
                ",
                params![produit_id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        let should_be_default = is_default || supplier_count == 0;

        self.conn
            .execute(
                "
                INSERT INTO produit_fournisseurs (
                    uuid,
                    produit_id,
                    fournisseur_id,
                    reference_fournisseur,
                    prix_achat,
                    delai_livraison,
                    is_default,
                    actif,
                    created_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, ?8)
                ",
                params![
                    generate_uuid(),
                    produit_id,
                    supplier.fournisseur_id,
                    Self::clean_optional(&supplier.reference_fournisseur),
                    supplier.prix_achat.unwrap_or(0.0),
                    supplier.delai_livraison,
                    if should_be_default { 1 } else { 0 },
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn remove_supplier(&self, produit_id: i32, fournisseur_id: i32) -> Result<(), String> {
        let was_default: Option<i32> = self
            .conn
            .query_row(
                "
                SELECT is_default
                FROM produit_fournisseurs
                WHERE produit_id = ?1
                  AND fournisseur_id = ?2
                  AND deleted_at IS NULL
                ",
                params![produit_id, fournisseur_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let was_default =
            was_default.ok_or_else(|| "Association produit-fournisseur introuvable".to_string())?;

        self.conn
            .execute(
                "
                UPDATE produit_fournisseurs
                SET
                    actif = 0,
                    deleted_at = ?1
                WHERE produit_id = ?2
                  AND fournisseur_id = ?3
                  AND deleted_at IS NULL
                ",
                params![now(), produit_id, fournisseur_id],
            )
            .map_err(|e| e.to_string())?;

        if was_default == 1 {
            let next_relation_id: Option<i32> = self
                .conn
                .query_row(
                    "
                    SELECT id
                    FROM produit_fournisseurs
                    WHERE produit_id = ?1
                      AND deleted_at IS NULL
                      AND actif = 1
                    ORDER BY id ASC
                    LIMIT 1
                    ",
                    params![produit_id],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|e| e.to_string())?;

            if let Some(next_relation_id) = next_relation_id {
                self.conn
                    .execute(
                        "
                        UPDATE produit_fournisseurs
                        SET is_default = 1
                        WHERE id = ?1
                        ",
                        params![next_relation_id],
                    )
                    .map_err(|e| e.to_string())?;
            }
        }

        Ok(())
    }
}

impl<'a> ProduitRepository<'a> {
    fn validate_references(&self, data: &CreateProduitRequest) -> Result<(), String> {
        if let Some(id) = data.categorie_id {
            if !self.category_exists(id)? {
                return Err("Catégorie introuvable ou inactive".to_string());
            }
        }

        if let Some(id) = data.marque_id {
            if !self.brand_exists(id)? {
                return Err("Marque introuvable ou inactive".to_string());
            }
        }

        if let Some(id) = data.unite_id {
            if !self.unit_exists(id)? {
                return Err("Unité introuvable ou inactive".to_string());
            }
        }

        if let Some(id) = data.depot_id {
            if !self.depot_exists(id)? {
                return Err("Dépôt introuvable ou inactif".to_string());
            }
        }

        Ok(())
    }

    fn validate_update_references(&self, data: &UpdateProduitRequest) -> Result<(), String> {
        if let Some(id) = data.categorie_id {
            if !self.category_exists(id)? {
                return Err("Catégorie introuvable ou inactive".to_string());
            }
        }

        if let Some(id) = data.marque_id {
            if !self.brand_exists(id)? {
                return Err("Marque introuvable ou inactive".to_string());
            }
        }

        if let Some(id) = data.unite_id {
            if !self.unit_exists(id)? {
                return Err("Unité introuvable ou inactive".to_string());
            }
        }

        if let Some(id) = data.depot_id {
            if !self.depot_exists(id)? {
                return Err("Dépôt introuvable ou inactif".to_string());
            }
        }

        Ok(())
    }

    fn validate_create_data(&self, data: &CreateProduitRequest) -> Result<(), String> {
        if data.nom.trim().is_empty() {
            return Err("Le nom du produit est obligatoire".to_string());
        }

        if data.reference.trim().is_empty() {
            return Err("La référence du produit est obligatoire".to_string());
        }

        if data.prix_achat < 0.0 {
            return Err("Le prix d'achat ne peut pas être négatif".to_string());
        }

        if data.prix_vente < 0.0 {
            return Err("Le prix de vente ne peut pas être négatif".to_string());
        }

        if data.prix_gros < 0.0 {
            return Err("Le prix de gros ne peut pas être négatif".to_string());
        }

        if data.quantite < 0.0 {
            return Err("La quantité ne peut pas être négative".to_string());
        }

        if data.seuil_min < 0.0 {
            return Err("Le seuil minimum ne peut pas être négatif".to_string());
        }

        if data.tva < 0.0 || data.tva > 100.0 {
            return Err("Le taux de TVA est invalide".to_string());
        }

        if self.exists_reference(&data.reference, None)? {
            return Err("Cette référence est déjà utilisée".to_string());
        }

        if let Some(code_barre) = data.code_barre.as_deref() {
            if self.exists_barcode(code_barre, None)? {
                return Err("Ce code-barres est déjà utilisé".to_string());
            }
        }

        self.validate_references(data)?;

        Ok(())
    }

    fn validate_update_data(&self, data: &UpdateProduitRequest) -> Result<(), String> {
        if data.id <= 0 {
            return Err("Produit invalide".to_string());
        }

        if self.find_by_id(data.id)?.is_none() {
            return Err("Produit introuvable".to_string());
        }

        if data.nom.trim().is_empty() {
            return Err("Le nom du produit est obligatoire".to_string());
        }

        if data.reference.trim().is_empty() {
            return Err("La référence du produit est obligatoire".to_string());
        }

        if data.prix_achat < 0.0 || data.prix_vente < 0.0 || data.prix_gros < 0.0 {
            return Err("Les prix ne peuvent pas être négatifs".to_string());
        }

        if data.quantite < 0.0 {
            return Err("La quantité ne peut pas être négative".to_string());
        }

        if data.seuil_min < 0.0 {
            return Err("Le seuil minimum ne peut pas être négatif".to_string());
        }

        if data.tva < 0.0 || data.tva > 100.0 {
            return Err("Le taux de TVA est invalide".to_string());
        }

        if self.exists_reference(&data.reference, Some(data.id))? {
            return Err("Cette référence est déjà utilisée".to_string());
        }

        if let Some(code_barre) = data.code_barre.as_deref() {
            if self.exists_barcode(code_barre, Some(data.id))? {
                return Err("Ce code-barres est déjà utilisé".to_string());
            }
        }

        self.validate_update_references(data)?;

        Ok(())
    }

    fn insert_stock_initial(
        tx: &Transaction<'_>,
        produit_id: i32,
        depot_id: Option<i32>,
        quantite: f64,
    ) -> Result<(), String> {
        let Some(depot_id) = depot_id else {
            return Ok(());
        };

        tx.execute(
            "
            INSERT INTO stock_actuel (
                uuid,
                produit_id,
                depot_id,
                quantite,
                updated_at
            )
            VALUES (?1, ?2, ?3, ?4, ?5)

            ON CONFLICT(produit_id, depot_id)
            DO UPDATE SET
                quantite = excluded.quantite,
                updated_at = excluded.updated_at
            ",
            params![generate_uuid(), produit_id, depot_id, quantite, now(),],
        )
        .map_err(|e| e.to_string())?;

        Ok(())
    }

    fn insert_initial_stock_movement(
        tx: &Transaction<'_>,
        produit_id: i32,
        depot_id: Option<i32>,
        quantite: f64,
        reference: &str,
    ) -> Result<(), String> {
        if quantite <= 0.0 {
            return Ok(());
        }

        tx.execute(
            "
            INSERT INTO stock_mouvements (
                uuid,
                produit_id,
                depot_id,
                type,
                quantite,
                stock_avant,
                stock_apres,
                reference_document,
                created_at
            )
            VALUES (?1, ?2, ?3, 'INITIAL', ?4, 0, ?4, ?5, ?6)
            ",
            params![
                generate_uuid(),
                produit_id,
                depot_id,
                quantite,
                reference,
                now(),
            ],
        )
        .map_err(|e| e.to_string())?;

        Ok(())
    }

    fn insert_images(
        tx: &Transaction<'_>,
        produit_id: i32,
        images: &[CreateProduitImageRequest],
    ) -> Result<(), String> {
        if images.is_empty() {
            return Ok(());
        }

        let requested_principal = images
            .iter()
            .position(|image| image.is_principal.unwrap_or(false));

        for (index, image) in images.iter().enumerate() {
            if image.image_path.trim().is_empty() {
                continue;
            }

            let is_principal = match requested_principal {
                Some(principal_index) => principal_index == index,
                None => index == 0,
            };

            tx.execute(
                "
                INSERT INTO produit_images (
                    uuid,
                    produit_id,
                    image_path,
                    ordre,
                    is_principal,
                    created_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                ",
                params![
                    generate_uuid(),
                    produit_id,
                    image.image_path.trim(),
                    image.ordre.unwrap_or((index + 1) as i32),
                    if is_principal { 1 } else { 0 },
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;
        }

        Ok(())
    }

    fn replace_images(
        tx: &Transaction<'_>,
        produit_id: i32,
        images: &[CreateProduitImageRequest],
    ) -> Result<(), String> {
        tx.execute(
            "
            DELETE FROM produit_images
            WHERE produit_id = ?1
            ",
            params![produit_id],
        )
        .map_err(|e| e.to_string())?;

        Self::insert_images(tx, produit_id, images)
    }

    fn insert_suppliers(
        &self,
        tx: &Transaction<'_>,
        produit_id: i32,
        suppliers: &[CreateProduitFournisseurRequest],
    ) -> Result<(), String> {
        if suppliers.is_empty() {
            return Ok(());
        }

        let requested_default = suppliers
            .iter()
            .position(|supplier| supplier.is_default.unwrap_or(false));

        for (index, supplier) in suppliers.iter().enumerate() {
            if !self.supplier_exists(supplier.fournisseur_id)? {
                return Err(format!(
                    "Le fournisseur {} est introuvable ou inactif",
                    supplier.fournisseur_id
                ));
            }

            let duplicate_count: i64 = tx
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM produit_fournisseurs
                    WHERE produit_id = ?1
                      AND fournisseur_id = ?2
                      AND deleted_at IS NULL
                    ",
                    params![produit_id, supplier.fournisseur_id],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?;

            if duplicate_count > 0 {
                continue;
            }

            let is_default = match requested_default {
                Some(default_index) => default_index == index,
                None => index == 0,
            };

            tx.execute(
                "
                INSERT INTO produit_fournisseurs (
                    uuid,
                    produit_id,
                    fournisseur_id,
                    reference_fournisseur,
                    prix_achat,
                    delai_livraison,
                    is_default,
                    actif,
                    created_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, ?8)
                ",
                params![
                    generate_uuid(),
                    produit_id,
                    supplier.fournisseur_id,
                    Self::clean_optional(&supplier.reference_fournisseur),
                    supplier.prix_achat.unwrap_or(0.0),
                    supplier.delai_livraison,
                    if is_default { 1 } else { 0 },
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;
        }

        Ok(())
    }

    fn replace_suppliers(
        &self,
        tx: &Transaction<'_>,
        produit_id: i32,
        suppliers: &[CreateProduitFournisseurRequest],
    ) -> Result<(), String> {
        tx.execute(
            "
            UPDATE produit_fournisseurs
            SET actif = 0,
                deleted_at = ?1
            WHERE produit_id = ?2
              AND deleted_at IS NULL
            ",
            params![now(), produit_id],
        )
        .map_err(|e| e.to_string())?;

        self.insert_suppliers(tx, produit_id, suppliers)
    }

    fn insert_promotion(
        tx: &Transaction<'_>,
        produit_id: i32,
        promotion: &CreatePromotionRequest,
    ) -> Result<(), String> {
        if promotion.nom.trim().is_empty() {
            return Err("Le nom de la promotion est obligatoire".to_string());
        }

        let prix = promotion.prix.unwrap_or(0.0);
        let pourcentage = promotion.pourcentage.unwrap_or(0.0);

        if prix <= 0.0 && pourcentage <= 0.0 {
            return Err("La promotion doit contenir un prix ou un pourcentage".to_string());
        }

        if pourcentage < 0.0 || pourcentage > 100.0 {
            return Err("Le pourcentage promotionnel doit être compris entre 0 et 100".to_string());
        }

        if let (Some(date_debut), Some(date_fin)) = (
            promotion.date_debut.as_deref(),
            promotion.date_fin.as_deref(),
        ) {
            if !date_debut.trim().is_empty() && !date_fin.trim().is_empty() && date_fin < date_debut
            {
                return Err("La date de fin doit être postérieure à la date de début".to_string());
            }
        }

        tx.execute(
            "
            INSERT INTO promotions (
                uuid,
                produit_id,
                nom,
                prix,
                pourcentage,
                date_debut,
                date_fin,
                active,
                created_at
            )
            VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
            ",
            params![
                generate_uuid(),
                produit_id,
                promotion.nom.trim(),
                prix,
                pourcentage,
                Self::clean_optional(&promotion.date_debut),
                Self::clean_optional(&promotion.date_fin),
                if promotion.active.unwrap_or(true) {
                    1
                } else {
                    0
                },
                now(),
            ],
        )
        .map_err(|e| e.to_string())?;

        Ok(())
    }

    fn update_stock_quantity(
        tx: &Transaction<'_>,
        produit_id: i32,
        old_depot_id: Option<i32>,
        new_depot_id: Option<i32>,
        new_quantity: f64,
        reference: &str,
    ) -> Result<(), String> {
        let old_quantity: f64 = match old_depot_id {
            Some(depot_id) => tx
                .query_row(
                    "
                    SELECT COALESCE(quantite, 0)
                    FROM stock_actuel
                    WHERE produit_id = ?1
                      AND depot_id = ?2
                    ",
                    params![produit_id, depot_id],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|e| e.to_string())?
                .unwrap_or(0.0),

            None => 0.0,
        };

        if old_depot_id != new_depot_id {
            if let Some(old_depot_id) = old_depot_id {
                tx.execute(
                    "
                    DELETE FROM stock_actuel
                    WHERE produit_id = ?1
                      AND depot_id = ?2
                    ",
                    params![produit_id, old_depot_id],
                )
                .map_err(|e| e.to_string())?;
            }
        }

        if let Some(new_depot_id) = new_depot_id {
            tx.execute(
                "
                INSERT INTO stock_actuel (
                    uuid,
                    produit_id,
                    depot_id,
                    quantite,
                    updated_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5)

                ON CONFLICT(produit_id, depot_id)
                DO UPDATE SET
                    quantite = excluded.quantite,
                    updated_at = excluded.updated_at
                ",
                params![
                    generate_uuid(),
                    produit_id,
                    new_depot_id,
                    new_quantity,
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;
        }

        if (old_quantity - new_quantity).abs() > f64::EPSILON {
            tx.execute(
                "
                INSERT INTO stock_mouvements (
                    uuid,
                    produit_id,
                    depot_id,
                    type,
                    quantite,
                    stock_avant,
                    stock_apres,
                    reference_document,
                    created_at
                )
                VALUES (?1, ?2, ?3, 'AJUSTEMENT', ?4, ?5, ?6, ?7, ?8)
                ",
                params![
                    generate_uuid(),
                    produit_id,
                    new_depot_id,
                    (new_quantity - old_quantity).abs(),
                    old_quantity,
                    new_quantity,
                    reference,
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;
        }

        Ok(())
    }

    fn has_document_lines(&self, id: i32) -> Result<bool, String> {
        let devis_count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM devis_lignes
                WHERE produit_id = ?1
                ",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        let facture_count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM facture_lignes
                WHERE produit_id = ?1
                ",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        Ok(devis_count > 0 || facture_count > 0)
    }

    fn has_stock_movements(&self, id: i32) -> Result<bool, String> {
        let count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM stock_mouvements
                WHERE produit_id = ?1
                ",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        Ok(count > 0)
    }

    fn current_stock(&self, id: i32) -> Result<f64, String> {
        self.conn
            .query_row(
                "
                SELECT COALESCE(SUM(quantite), 0)
                FROM stock_actuel
                WHERE produit_id = ?1
                ",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())
    }
}

impl<'a> Repository<Produit, CreateProduitRequest, UpdateProduitRequest> for ProduitRepository<'a> {
    fn create(&self, data: &CreateProduitRequest) -> Result<i32, String> {
        self.validate_create_data(data)?;

        let tx = self
            .conn
            .unchecked_transaction()
            .map_err(|e| e.to_string())?;

        tx.execute(
            "
            INSERT INTO produits (
                uuid,
                nom,
                reference,
                description,
                categorie_id,
                marque_id,
                unite_id,
                depot_id,
                tva,
                prix_achat,
                prix_vente,
                prix_gros,
                quantite,
                seuil_min,
                code_barre,
                actif,
                created_at
            )
            VALUES (
                ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8,
                ?9, ?10, ?11, ?12, ?13, ?14, ?15, 1, ?16
            )
            ",
            params![
                generate_uuid(),
                data.nom.trim(),
                data.reference.trim(),
                Self::clean_optional(&data.description),
                data.categorie_id,
                data.marque_id,
                data.unite_id,
                data.depot_id,
                data.tva,
                data.prix_achat,
                data.prix_vente,
                data.prix_gros,
                data.quantite,
                data.seuil_min,
                Self::clean_optional(&data.code_barre),
                now(),
            ],
        )
        .map_err(|e| e.to_string())?;

        let produit_id = tx.last_insert_rowid() as i32;

        Self::insert_stock_initial(&tx, produit_id, data.depot_id, data.quantite)?;

        Self::insert_initial_stock_movement(
            &tx,
            produit_id,
            data.depot_id,
            data.quantite,
            data.reference.trim(),
        )?;

        Self::insert_images(&tx, produit_id, &data.images)?;

        self.insert_suppliers(&tx, produit_id, &data.fournisseurs)?;

        if let Some(promotion) = data.promotion.as_ref() {
            Self::insert_promotion(&tx, produit_id, promotion)?;
        }

        tx.commit().map_err(|e| e.to_string())?;

        Ok(produit_id)
    }

    fn update(&self, data: &UpdateProduitRequest) -> Result<(), String> {
        self.validate_update_data(data)?;

        let old_product = self
            .find_by_id(data.id)?
            .ok_or_else(|| "Produit introuvable".to_string())?;

        let tx = self
            .conn
            .unchecked_transaction()
            .map_err(|e| e.to_string())?;

        let affected_rows = tx
            .execute(
                "
                UPDATE produits
                SET
                    nom = ?1,
                    reference = ?2,
                    description = ?3,
                    categorie_id = ?4,
                    marque_id = ?5,
                    unite_id = ?6,
                    depot_id = ?7,
                    tva = ?8,
                    prix_achat = ?9,
                    prix_vente = ?10,
                    prix_gros = ?11,
                    quantite = ?12,
                    seuil_min = ?13,
                    code_barre = ?14
                WHERE id = ?15
                  AND deleted_at IS NULL
                ",
                params![
                    data.nom.trim(),
                    data.reference.trim(),
                    Self::clean_optional(&data.description),
                    data.categorie_id,
                    data.marque_id,
                    data.unite_id,
                    data.depot_id,
                    data.tva,
                    data.prix_achat,
                    data.prix_vente,
                    data.prix_gros,
                    data.quantite,
                    data.seuil_min,
                    Self::clean_optional(&data.code_barre),
                    data.id,
                ],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Produit introuvable".to_string());
        }

        Self::update_stock_quantity(
            &tx,
            data.id,
            old_product.depot_id,
            data.depot_id,
            data.quantite,
            data.reference.trim(),
        )?;

        Self::insert_price_history(&tx, &old_product, data)?;

        Self::replace_images(&tx, data.id, &data.images)?;

        self.replace_suppliers(&tx, data.id, &data.fournisseurs)?;

        tx.commit().map_err(|e| e.to_string())?;

        Ok(())
    }

    fn find_by_id(&self, id: i32) -> Result<Option<Produit>, String> {
        ProduitRepository::find_by_id(self, id)
    }

    fn find_all(&self) -> Result<Vec<Produit>, String> {
        let list = self.find_all_list()?;
        let mut produits = Vec::with_capacity(list.len());

        for item in list {
            if let Some(produit) = ProduitRepository::find_by_id(self, item.id)? {
                produits.push(produit);
            }
        }

        Ok(produits)
    }

    fn soft_delete(&self, id: i32) -> Result<(), String> {
        if self.find_by_id(id)?.is_none() {
            return Err("Produit introuvable".to_string());
        }

        let stock = self.current_stock(id)?;

        if stock > 0.0 {
            return Err(
                "Impossible de supprimer ce produit car son stock n'est pas nul".to_string(),
            );
        }

        let tx = self
            .conn
            .unchecked_transaction()
            .map_err(|e| e.to_string())?;

        tx.execute(
            "
            UPDATE produits
            SET
                actif = 0,
                deleted_at = ?1
            WHERE id = ?2
              AND deleted_at IS NULL
            ",
            params![now(), id],
        )
        .map_err(|e| e.to_string())?;

        tx.execute(
            "
            UPDATE produit_fournisseurs
            SET
                actif = 0,
                deleted_at = ?1
            WHERE produit_id = ?2
              AND deleted_at IS NULL
            ",
            params![now(), id],
        )
        .map_err(|e| e.to_string())?;

        tx.execute(
            "
            UPDATE promotions
            SET active = 0
            WHERE produit_id = ?1
            ",
            params![id],
        )
        .map_err(|e| e.to_string())?;

        tx.commit().map_err(|e| e.to_string())?;

        // let _ = produit;

        Ok(())
    }

    fn remove(&self, id: i32) -> Result<(), String> {
        if self.find_by_id(id)?.is_none() {
            return Err("Produit introuvable".to_string());
        }

        let stock = self.current_stock(id)?;

        if stock != 0.0 {
            return Err(
                "Impossible de supprimer définitivement ce produit car son stock n'est pas nul"
                    .to_string(),
            );
        }

        if self.has_document_lines(id)? {
            return Err(
                "Impossible de supprimer définitivement ce produit car il est utilisé dans des devis ou des factures"
                    .to_string(),
            );
        }

        if self.has_stock_movements(id)? {
            return Err(
                "Impossible de supprimer définitivement ce produit car il possède un historique de stock"
                    .to_string(),
            );
        }

        let tx = self
            .conn
            .unchecked_transaction()
            .map_err(|e| e.to_string())?;

        tx.execute(
            "
            DELETE FROM produit_images
            WHERE produit_id = ?1
            ",
            params![id],
        )
        .map_err(|e| e.to_string())?;

        tx.execute(
            "
            DELETE FROM promotions
            WHERE produit_id = ?1
            ",
            params![id],
        )
        .map_err(|e| e.to_string())?;

        tx.execute(
            "
            DELETE FROM produit_fournisseurs
            WHERE produit_id = ?1
            ",
            params![id],
        )
        .map_err(|e| e.to_string())?;

        tx.execute(
            "
            DELETE FROM stock_actuel
            WHERE produit_id = ?1
            ",
            params![id],
        )
        .map_err(|e| e.to_string())?;

        let affected_rows = tx
            .execute(
                "
                DELETE FROM produits
                WHERE id = ?1
                ",
                params![id],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Produit introuvable".to_string());
        }

        tx.commit().map_err(|e| e.to_string())?;

        Ok(())
    }
}
