#![allow(dead_code)]

use rusqlite::{params, Connection, OptionalExtension};

use crate::models::{
    CreateFournisseurRequest, Fournisseur, FournisseurFilter, UpdateFournisseurRequest,
};
use crate::utils::{generate_uuid, now};

use super::base_repository::{Page, Repository};

pub struct FournisseurRepository<'a> {
    conn: &'a Connection,
}

impl<'a> FournisseurRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Fournisseur> {
        Ok(Fournisseur {
            id: row.get(0)?,
            uuid: row.get(1)?,
            nom: row.get(2)?,
            email: row.get(3)?,
            telephone: row.get(4)?,
            adresse: row.get(5)?,
            ville: row.get(6)?,
            r#type: row.get(7)?,
            ice: row.get(8)?,
            rc: row.get(9)?,
            delai_livraison: row.get(10)?,
            actif: row.get::<_, i32>(11)? == 1,
            created_at: row.get(12)?,
        })
    }

    fn normalize_type(value: &str) -> String {
        match value.trim().to_uppercase().as_str() {
            "ENTREPRISE" => "ENTREPRISE".to_string(),
            _ => "PARTICULIER".to_string(),
        }
    }

    pub fn exists_by_name(&self, nom: &str, exclude_id: Option<i32>) -> Result<bool, String> {
        let normalized = nom.trim();

        let count: i64 = match exclude_id {
            Some(id) => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM fournisseurs
                    WHERE LOWER(TRIM(nom)) = LOWER(TRIM(?1))
                      AND id != ?2
                      AND deleted_at IS NULL
                    ",
                    params![normalized, id],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,

            None => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM fournisseurs
                    WHERE LOWER(TRIM(nom)) = LOWER(TRIM(?1))
                      AND deleted_at IS NULL
                    ",
                    params![normalized],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,
        };

        Ok(count > 0)
    }

    pub fn exists_by_email(&self, email: &str, exclude_id: Option<i32>) -> Result<bool, String> {
        if email.trim().is_empty() {
            return Ok(false);
        }

        let count: i64 = match exclude_id {
            Some(id) => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM fournisseurs
                    WHERE LOWER(TRIM(email)) = LOWER(TRIM(?1))
                      AND id != ?2
                      AND deleted_at IS NULL
                    ",
                    params![email.trim(), id],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,

            None => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM fournisseurs
                    WHERE LOWER(TRIM(email)) = LOWER(TRIM(?1))
                      AND deleted_at IS NULL
                    ",
                    params![email.trim()],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,
        };

        Ok(count > 0)
    }

    pub fn exists_by_ice(&self, ice: &str, exclude_id: Option<i32>) -> Result<bool, String> {
        if ice.trim().is_empty() {
            return Ok(false);
        }

        let count: i64 = match exclude_id {
            Some(id) => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM fournisseurs
                    WHERE TRIM(ice) = TRIM(?1)
                      AND id != ?2
                      AND deleted_at IS NULL
                    ",
                    params![ice.trim(), id],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,

            None => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM fournisseurs
                    WHERE TRIM(ice) = TRIM(?1)
                      AND deleted_at IS NULL
                    ",
                    params![ice.trim()],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,
        };

        Ok(count > 0)
    }

    pub fn has_products(&self, id: i32) -> Result<bool, String> {
        let count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM produit_fournisseurs
                WHERE fournisseur_id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        Ok(count > 0)
    }

    pub fn toggle_active(&self, id: i32) -> Result<bool, String> {
        let current_status: Option<i32> = self
            .conn
            .query_row(
                "
                SELECT actif
                FROM fournisseurs
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let current_status = current_status.ok_or_else(|| "Fournisseur introuvable".to_string())?;

        let new_status = if current_status == 1 { 0 } else { 1 };

        self.conn
            .execute(
                "
                UPDATE fournisseurs
                SET actif = ?1
                WHERE id = ?2
                  AND deleted_at IS NULL
                ",
                params![new_status, id],
            )
            .map_err(|e| e.to_string())?;

        Ok(new_status == 1)
    }

    pub fn search(&self, filter: &FournisseurFilter) -> Result<Page<Fournisseur>, String> {
        let all = self.find_all()?;

        let search = filter.search.as_deref().unwrap_or("").trim().to_lowercase();

        let filtered: Vec<Fournisseur> = all
            .into_iter()
            .filter(|fournisseur| {
                let matches_search = search.is_empty()
                    || fournisseur.nom.to_lowercase().contains(&search)
                    || fournisseur
                        .email
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || fournisseur
                        .telephone
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || fournisseur
                        .ville
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || fournisseur
                        .ice
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || fournisseur
                        .rc
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search);

                let matches_active = match filter.actif {
                    Some(actif) => fournisseur.actif == actif,
                    None => true,
                };

                matches_search && matches_active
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

    pub fn find_active(&self) -> Result<Vec<Fournisseur>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    email,
                    telephone,
                    adresse,
                    ville,
                    type,
                    ice,
                    rc,
                    delai_livraison,
                    actif,
                    created_at
                FROM fournisseurs
                WHERE actif = 1
                  AND deleted_at IS NULL
                ORDER BY nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut fournisseurs = Vec::new();

        for row in rows {
            fournisseurs.push(row.map_err(|e| e.to_string())?);
        }

        Ok(fournisseurs)
    }

    pub fn product_prices(&self, fournisseur_id: i32) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    pf.id,
                    pf.produit_id,
                    p.reference,
                    p.nom,
                    pf.reference_fournisseur,
                    COALESCE(pf.prix_achat, 0),
                    pf.delai_livraison,
                    pf.is_default,
                    pf.created_at
                FROM produit_fournisseurs pf
                INNER JOIN produits p ON p.id = pf.produit_id
                WHERE pf.fournisseur_id = ?1
                  AND pf.deleted_at IS NULL
                  AND p.deleted_at IS NULL
                ORDER BY p.nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![fournisseur_id], |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i32>(0)?,
                    "produit_id": row.get::<_, i32>(1)?,
                    "produit_reference": row.get::<_, Option<String>>(2)?,
                    "produit_nom": row.get::<_, String>(3)?,
                    "reference_fournisseur": row.get::<_, Option<String>>(4)?,
                    "prix_achat": row.get::<_, f64>(5)?,
                    "delai_livraison": row.get::<_, Option<i32>>(6)?,
                    "is_default": row.get::<_, Option<i32>>(7)?.unwrap_or(0) == 1,
                    "created_at": row.get::<_, Option<String>>(8)?,
                }))
            })
            .map_err(|e| e.to_string())?;

        let mut result = Vec::new();
        for row in rows {
            result.push(row.map_err(|e| e.to_string())?);
        }

        Ok(result)
    }

    pub fn purchase_history(&self, fournisseur_id: i32) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    'COMMANDE' AS type_document,
                    bc.id,
                    bc.numero,
                    bc.date_emission AS date_document,
                    bc.statut,
                    bcl.produit_id,
                    p.reference,
                    COALESCE(p.nom, bcl.description),
                    bcl.quantite,
                    bcl.prix_unitaire_ht,
                    bcl.total_ht
                FROM bons_commande bc
                INNER JOIN bons_commande_lignes bcl ON bcl.bon_commande_id = bc.id
                LEFT JOIN produits p ON p.id = bcl.produit_id
                WHERE bc.fournisseur_id = ?1
                  AND bc.deleted_at IS NULL

                UNION ALL

                SELECT
                    'RECEPTION' AS type_document,
                    br.id,
                    br.numero,
                    br.date AS date_document,
                    br.statut,
                    brl.produit_id,
                    p.reference,
                    COALESCE(p.nom, brl.description),
                    brl.quantite_recue,
                    NULL AS prix_unitaire_ht,
                    NULL AS total_ht
                FROM bons_reception br
                INNER JOIN bons_reception_lignes brl ON brl.bon_reception_id = br.id
                LEFT JOIN produits p ON p.id = brl.produit_id
                WHERE br.fournisseur_id = ?1
                  AND br.deleted_at IS NULL

                ORDER BY date_document DESC, id DESC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![fournisseur_id], |row| {
                Ok(serde_json::json!({
                    "type_document": row.get::<_, String>(0)?,
                    "id": row.get::<_, i32>(1)?,
                    "numero": row.get::<_, String>(2)?,
                    "date_document": row.get::<_, Option<String>>(3)?,
                    "statut": row.get::<_, String>(4)?,
                    "produit_id": row.get::<_, Option<i32>>(5)?,
                    "produit_reference": row.get::<_, Option<String>>(6)?,
                    "produit_nom": row.get::<_, Option<String>>(7)?,
                    "quantite": row.get::<_, f64>(8)?,
                    "prix_unitaire_ht": row.get::<_, Option<f64>>(9)?,
                    "total_ht": row.get::<_, Option<f64>>(10)?,
                }))
            })
            .map_err(|e| e.to_string())?;

        let mut result = Vec::new();
        for row in rows {
            result.push(row.map_err(|e| e.to_string())?);
        }

        Ok(result)
    }
}

impl<'a> Repository<Fournisseur, CreateFournisseurRequest, UpdateFournisseurRequest>
    for FournisseurRepository<'a>
{
    fn create(&self, data: &CreateFournisseurRequest) -> Result<i32, String> {
        if data.nom.trim().is_empty() {
            return Err("Le nom du fournisseur est obligatoire".to_string());
        }

        if self.exists_by_name(&data.nom, None)? {
            return Err("Un fournisseur avec ce nom existe déjà".to_string());
        }

        if let Some(email) = data.email.as_deref() {
            if self.exists_by_email(email, None)? {
                return Err("Cet email est déjà utilisé".to_string());
            }
        }

        if let Some(ice) = data.ice.as_deref() {
            if self.exists_by_ice(ice, None)? {
                return Err("Cet ICE est déjà utilisé".to_string());
            }
        }

        self.conn
            .execute(
                "
                INSERT INTO fournisseurs (
                    uuid,
                    nom,
                    email,
                    telephone,
                    adresse,
                    ville,
                    type,
                    ice,
                    rc,
                    delai_livraison,
                    actif,
                    created_at
                )
                VALUES (
                    ?1, ?2, ?3, ?4, ?5,
                    ?6, ?7, ?8, ?9, ?10, 1, ?11
                )
                ",
                params![
                    generate_uuid(),
                    data.nom.trim(),
                    data.email
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.telephone
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.adresse
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.ville
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    Self::normalize_type(&data.r#type),
                    data.ice
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.rc
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.delai_livraison,
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    fn update(&self, data: &UpdateFournisseurRequest) -> Result<(), String> {
        if data.id <= 0 {
            return Err("Fournisseur invalide".to_string());
        }

        if data.nom.trim().is_empty() {
            return Err("Le nom du fournisseur est obligatoire".to_string());
        }

        if self.find_by_id(data.id)?.is_none() {
            return Err("Fournisseur introuvable".to_string());
        }

        if self.exists_by_name(&data.nom, Some(data.id))? {
            return Err("Un fournisseur avec ce nom existe déjà".to_string());
        }

        if let Some(email) = data.email.as_deref() {
            if self.exists_by_email(email, Some(data.id))? {
                return Err("Cet email est déjà utilisé".to_string());
            }
        }

        if let Some(ice) = data.ice.as_deref() {
            if self.exists_by_ice(ice, Some(data.id))? {
                return Err("Cet ICE est déjà utilisé".to_string());
            }
        }

        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE fournisseurs
                SET
                    nom = ?1,
                    email = ?2,
                    telephone = ?3,
                    adresse = ?4,
                    ville = ?5,
                    type = ?6,
                    ice = ?7,
                    rc = ?8,
                    delai_livraison = ?9
                WHERE id = ?10
                  AND deleted_at IS NULL
                ",
                params![
                    data.nom.trim(),
                    data.email
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.telephone
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.adresse
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.ville
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    Self::normalize_type(&data.r#type),
                    data.ice
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.rc
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.delai_livraison,
                    data.id,
                ],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Fournisseur introuvable".to_string());
        }

        Ok(())
    }

    fn find_by_id(&self, id: i32) -> Result<Option<Fournisseur>, String> {
        self.conn
            .query_row(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    email,
                    telephone,
                    adresse,
                    ville,
                    type,
                    ice,
                    rc,
                    delai_livraison,
                    actif,
                    created_at
                FROM fournisseurs
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                Self::map_row,
            )
            .optional()
            .map_err(|e| e.to_string())
    }

    fn find_all(&self) -> Result<Vec<Fournisseur>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    email,
                    telephone,
                    adresse,
                    ville,
                    type,
                    ice,
                    rc,
                    delai_livraison,
                    actif,
                    created_at
                FROM fournisseurs
                WHERE deleted_at IS NULL
                ORDER BY nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut fournisseurs = Vec::new();

        for row in rows {
            fournisseurs.push(row.map_err(|e| e.to_string())?);
        }

        Ok(fournisseurs)
    }

    fn soft_delete(&self, id: i32) -> Result<(), String> {
        if self.has_products(id)? {
            return Err(
                "Impossible de supprimer ce fournisseur car il est associé à des produits"
                    .to_string(),
            );
        }

        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE fournisseurs
                SET
                    actif = 0,
                    deleted_at = ?1
                WHERE id = ?2
                  AND deleted_at IS NULL
                ",
                params![now(), id],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Fournisseur introuvable".to_string());
        }

        Ok(())
    }

    fn remove(&self, id: i32) -> Result<(), String> {
        if self.has_products(id)? {
            return Err(
                "Impossible de supprimer définitivement ce fournisseur car il est associé à des produits"
                    .to_string(),
            );
        }

        let affected_rows = self
            .conn
            .execute(
                "
                DELETE FROM fournisseurs
                WHERE id = ?1
                ",
                params![id],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Fournisseur introuvable".to_string());
        }

        Ok(())
    }
}

#[cfg(test)]
mod tests {

    use super::*;

    fn setup_database() -> Connection {
        let conn = Connection::open_in_memory().unwrap();

        conn.execute_batch(
            "
            PRAGMA foreign_keys = ON;

            CREATE TABLE fournisseurs(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uuid TEXT,
                nom TEXT,
                email TEXT,
                telephone TEXT,
                adresse TEXT,
                ville TEXT,
                type TEXT,
                ice TEXT,
                rc TEXT,
                delai_livraison INTEGER,
                actif INTEGER DEFAULT 1,
                deleted_at TEXT,
                deleted_by INTEGER,
                created_at TEXT
            );

            CREATE TABLE produit_fournisseurs(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                fournisseur_id INTEGER,
                deleted_at TEXT
            );
            ",
        )
        .unwrap();

        conn
    }

    #[test]
    fn create_fournisseur() {
        let conn = setup_database();

        let repo = FournisseurRepository::new(&conn);

        let id = repo
            .create(&CreateFournisseurRequest {
                nom: "HP".to_string(),
                email: Some("hp@test.com".to_string()),
                telephone: None,
                adresse: None,
                ville: None,
                r#type: "ENTREPRISE".to_string(),
                ice: None,
                rc: None,
                delai_livraison: Some(5),
            })
            .unwrap();

        let fournisseur = repo.find_by_id(id).unwrap().unwrap();

        assert_eq!(fournisseur.nom, "HP");
    }

    #[test]
    fn duplicate_name_should_fail() {
        let conn = setup_database();

        let repo = FournisseurRepository::new(&conn);

        repo.create(&CreateFournisseurRequest {
            nom: "Dell".to_string(),
            email: None,
            telephone: None,
            adresse: None,
            ville: None,
            r#type: "PARTICULIER".to_string(),
            ice: None,
            rc: None,
            delai_livraison: None,
        })
        .unwrap();

        let result = repo.create(&CreateFournisseurRequest {
            nom: "Dell".to_string(),
            email: None,
            telephone: None,
            adresse: None,
            ville: None,
            r#type: "PARTICULIER".to_string(),
            ice: None,
            rc: None,
            delai_livraison: None,
        });

        assert!(result.is_err());
    }

    #[test]
    fn duplicate_email_should_fail() {
        let conn = setup_database();

        let repo = FournisseurRepository::new(&conn);

        repo.create(&CreateFournisseurRequest {
            nom: "HP".to_string(),
            email: Some("test@test.com".to_string()),
            telephone: None,
            adresse: None,
            ville: None,
            r#type: "ENTREPRISE".to_string(),
            ice: None,
            rc: None,
            delai_livraison: None,
        })
        .unwrap();

        let result = repo.create(&CreateFournisseurRequest {
            nom: "Dell".to_string(),
            email: Some("test@test.com".to_string()),
            telephone: None,
            adresse: None,
            ville: None,
            r#type: "PARTICULIER".to_string(),
            ice: None,
            rc: None,
            delai_livraison: None,
        });

        assert!(result.is_err());
    }

    #[test]
    fn update_fournisseur() {
        let conn = setup_database();

        let repo = FournisseurRepository::new(&conn);

        let id = repo
            .create(&CreateFournisseurRequest {
                nom: "Canon".to_string(),
                email: None,
                telephone: None,
                adresse: None,
                ville: None,
                r#type: "ENTREPRISE".to_string(),
                ice: None,
                rc: None,
                delai_livraison: None,
            })
            .unwrap();

        repo.update(&UpdateFournisseurRequest {
            id,
            nom: "Canon France".to_string(),
            email: Some("contact@canon.fr".to_string()),
            telephone: None,
            adresse: None,
            ville: None,
            r#type: "ENTREPRISE".to_string(),
            ice: None,
            rc: None,
            delai_livraison: Some(7),
        })
        .unwrap();

        let fournisseur = repo.find_by_id(id).unwrap().unwrap();

        assert_eq!(fournisseur.nom, "Canon France");
    }

    #[test]
    fn toggle_active() {
        let conn = setup_database();

        let repo = FournisseurRepository::new(&conn);

        let id = repo
            .create(&CreateFournisseurRequest {
                nom: "Samsung".to_string(),
                email: None,
                telephone: None,
                adresse: None,
                ville: None,
                r#type: "PARTICULIER".to_string(),
                ice: None,
                rc: None,
                delai_livraison: None,
            })
            .unwrap();

        let actif = repo.toggle_active(id).unwrap();

        assert!(!actif);
    }

    #[test]
    fn search_by_name() {
        let conn = setup_database();

        let repo = FournisseurRepository::new(&conn);

        repo.create(&CreateFournisseurRequest {
            nom: "Logitech".to_string(),
            email: None,
            telephone: None,
            adresse: None,
            ville: Some("Casablanca".to_string()),
            r#type: "ENTREPRISE".to_string(),
            ice: None,
            rc: None,
            delai_livraison: None,
        })
        .unwrap();

        let result = repo
            .search(&FournisseurFilter {
                search: Some("Logitech".to_string()),
                actif: None,
                page: Some(1),
                page_size: Some(20),
            })
            .unwrap();

        assert_eq!(result.total, 1);
    }
}
