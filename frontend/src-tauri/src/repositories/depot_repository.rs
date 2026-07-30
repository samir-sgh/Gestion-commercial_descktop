#![allow(dead_code)]

use rusqlite::{params, Connection, OptionalExtension};

use crate::models::{CreateDepotRequest, Depot, DepotFilter, UpdateDepotRequest};
use crate::utils::{generate_uuid, now};

use super::base_repository::{Page, Repository};

pub struct DepotRepository<'a> {
    conn: &'a Connection,
}

impl<'a> DepotRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Depot> {
        Ok(Depot {
            id: row.get(0)?,
            uuid: row.get(1)?,
            nom: row.get(2)?,
            adresse: row.get(3)?,
            telephone: row.get(4)?,
            responsable: row.get(5)?,
            actif: row.get::<_, i32>(6)? == 1,
            created_at: row.get(7)?,
        })
    }

    pub fn exists_by_name(&self, nom: &str, exclude_id: Option<i32>) -> Result<bool, String> {
        let normalized_name = nom.trim();

        let count: i64 = match exclude_id {
            Some(id) => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM depots
                    WHERE LOWER(TRIM(nom)) = LOWER(TRIM(?1))
                      AND id != ?2
                      AND deleted_at IS NULL
                    ",
                    params![normalized_name, id],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,

            None => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM depots
                    WHERE LOWER(TRIM(nom)) = LOWER(TRIM(?1))
                      AND deleted_at IS NULL
                    ",
                    params![normalized_name],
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
                FROM produits
                WHERE depot_id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        Ok(count > 0)
    }

    pub fn has_current_stock(&self, id: i32) -> Result<bool, String> {
        let count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM stock_actuel
                WHERE depot_id = ?1
                  AND quantite != 0
                ",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        Ok(count > 0)
    }

    pub fn has_stock_movements(&self, id: i32) -> Result<bool, String> {
        let count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM stock_mouvements
                WHERE depot_id = ?1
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
                FROM depots
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let current_status = current_status.ok_or_else(|| "Dépôt introuvable".to_string())?;

        let new_status = if current_status == 1 { 0 } else { 1 };

        self.conn
            .execute(
                "
                UPDATE depots
                SET actif = ?1
                WHERE id = ?2
                  AND deleted_at IS NULL
                ",
                params![new_status, id],
            )
            .map_err(|e| e.to_string())?;

        Ok(new_status == 1)
    }

    pub fn search(&self, filter: &DepotFilter) -> Result<Page<Depot>, String> {
        let all_depots = self.find_all()?;

        let search = filter.search.as_deref().unwrap_or("").trim().to_lowercase();

        let filtered: Vec<Depot> = all_depots
            .into_iter()
            .filter(|depot| {
                let matches_search = search.is_empty()
                    || depot.nom.to_lowercase().contains(&search)
                    || depot
                        .adresse
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || depot
                        .telephone
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || depot
                        .responsable
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search);

                let matches_active = match filter.actif {
                    Some(actif) => depot.actif == actif,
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

    pub fn find_active(&self) -> Result<Vec<Depot>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    adresse,
                    telephone,
                    responsable,
                    actif,
                    created_at
                FROM depots
                WHERE actif = 1
                  AND deleted_at IS NULL
                ORDER BY nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut depots = Vec::new();

        for row in rows {
            depots.push(row.map_err(|e| e.to_string())?);
        }

        Ok(depots)
    }

    pub fn count_active(&self) -> Result<i64, String> {
        self.conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM depots
                WHERE actif = 1
                  AND deleted_at IS NULL
                ",
                [],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())
    }
}

impl<'a> Repository<Depot, CreateDepotRequest, UpdateDepotRequest> for DepotRepository<'a> {
    fn create(&self, data: &CreateDepotRequest) -> Result<i32, String> {
        if data.nom.trim().is_empty() {
            return Err("Le nom du dépôt est obligatoire".to_string());
        }

        if self.exists_by_name(&data.nom, None)? {
            return Err("Un dépôt avec ce nom existe déjà".to_string());
        }

        self.conn
            .execute(
                "
                INSERT INTO depots (
                    uuid,
                    nom,
                    adresse,
                    telephone,
                    responsable,
                    actif,
                    created_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6)
                ",
                params![
                    generate_uuid(),
                    data.nom.trim(),
                    data.adresse
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.telephone
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.responsable
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    fn update(&self, data: &UpdateDepotRequest) -> Result<(), String> {
        if data.id <= 0 {
            return Err("Dépôt invalide".to_string());
        }

        if data.nom.trim().is_empty() {
            return Err("Le nom du dépôt est obligatoire".to_string());
        }

        if self.find_by_id(data.id)?.is_none() {
            return Err("Dépôt introuvable".to_string());
        }

        if self.exists_by_name(&data.nom, Some(data.id))? {
            return Err("Un dépôt avec ce nom existe déjà".to_string());
        }

        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE depots
                SET
                    nom = ?1,
                    adresse = ?2,
                    telephone = ?3,
                    responsable = ?4
                WHERE id = ?5
                  AND deleted_at IS NULL
                ",
                params![
                    data.nom.trim(),
                    data.adresse
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.telephone
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.responsable
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.id,
                ],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Dépôt introuvable".to_string());
        }

        Ok(())
    }

    fn find_by_id(&self, id: i32) -> Result<Option<Depot>, String> {
        self.conn
            .query_row(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    adresse,
                    telephone,
                    responsable,
                    actif,
                    created_at
                FROM depots
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                Self::map_row,
            )
            .optional()
            .map_err(|e| e.to_string())
    }

    fn find_all(&self) -> Result<Vec<Depot>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    adresse,
                    telephone,
                    responsable,
                    actif,
                    created_at
                FROM depots
                WHERE deleted_at IS NULL
                ORDER BY nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut depots = Vec::new();

        for row in rows {
            depots.push(row.map_err(|e| e.to_string())?);
        }

        Ok(depots)
    }
    fn soft_delete(&self, id: i32) -> Result<(), String> {
        if self.has_current_stock(id)? {
            return Err(
                "Impossible de supprimer ce dépôt car il contient encore du stock".to_string(),
            );
        }

        if self.has_stock_movements(id)? {
            return Err(
                "Impossible de supprimer ce dépôt car il possède un historique de mouvements"
                    .to_string(),
            );
        }

        if self.has_products(id)? {
            return Err(
                "Impossible de supprimer ce dépôt car il est associé à des produits".to_string(),
            );
        }

        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE depots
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
            return Err("Dépôt introuvable".to_string());
        }

        Ok(())
    }

    fn remove(&self, id: i32) -> Result<(), String> {
        if self.has_current_stock(id)? {
            return Err(
                "Impossible de supprimer définitivement ce dépôt car il contient encore du stock"
                    .to_string(),
            );
        }

        if self.has_stock_movements(id)? {
            return Err(
                "Impossible de supprimer définitivement ce dépôt car il possède un historique de mouvements"
                    .to_string(),
            );
        }

        if self.has_products(id)? {
            return Err(
                "Impossible de supprimer définitivement ce dépôt car il est associé à des produits"
                    .to_string(),
            );
        }

        let affected_rows = self
            .conn
            .execute(
                "
                DELETE FROM depots
                WHERE id = ?1
                ",
                params![id],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Dépôt introuvable".to_string());
        }

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn setup_database() -> Connection {
        let conn = Connection::open_in_memory().expect("Impossible d'ouvrir la base de test");

        conn.execute_batch(
            "
            PRAGMA foreign_keys = ON;

            CREATE TABLE depots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uuid TEXT NOT NULL UNIQUE,
                nom TEXT NOT NULL UNIQUE,
                adresse TEXT,
                telephone TEXT,
                responsable TEXT,
                actif INTEGER DEFAULT 1,
                deleted_at TEXT,
                deleted_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE produits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                depot_id INTEGER,
                deleted_at TEXT,
                FOREIGN KEY(depot_id) REFERENCES depots(id)
            );

            CREATE TABLE stock_actuel (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uuid TEXT NOT NULL UNIQUE,
                produit_id INTEGER NOT NULL,
                depot_id INTEGER NOT NULL,
                quantite REAL DEFAULT 0,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(depot_id) REFERENCES depots(id)
            );

            CREATE TABLE stock_mouvements (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uuid TEXT NOT NULL UNIQUE,
                produit_id INTEGER NOT NULL,
                depot_id INTEGER,
                type TEXT NOT NULL,
                quantite REAL DEFAULT 0,
                stock_avant REAL DEFAULT 0,
                stock_apres REAL DEFAULT 0,
                reference_document TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(depot_id) REFERENCES depots(id)
            );
            ",
        )
        .expect("Impossible de créer le schéma de test");

        conn
    }

    #[test]
    fn create_and_find_depot() {
        let conn = setup_database();
        let repository = DepotRepository::new(&conn);

        let id = repository
            .create(&CreateDepotRequest {
                nom: "Dépôt Central".to_string(),
                adresse: Some("Casablanca".to_string()),
                telephone: Some("0600000000".to_string()),
                responsable: Some("Admin".to_string()),
            })
            .expect("Création impossible");

        let depot = repository
            .find_by_id(id)
            .expect("Erreur de recherche")
            .expect("Dépôt introuvable");

        assert_eq!(depot.nom, "Dépôt Central");
        assert_eq!(depot.adresse.as_deref(), Some("Casablanca"));
        assert!(depot.actif);
    }

    #[test]
    fn duplicate_name_is_rejected() {
        let conn = setup_database();
        let repository = DepotRepository::new(&conn);

        repository
            .create(&CreateDepotRequest {
                nom: "Dépôt Principal".to_string(),
                adresse: None,
                telephone: None,
                responsable: None,
            })
            .expect("Création initiale impossible");

        let result = repository.create(&CreateDepotRequest {
            nom: "Dépôt Principal".to_string(),
            adresse: None,
            telephone: None,
            responsable: None,
        });

        assert!(result.is_err());
    }

    #[test]
    fn update_depot() {
        let conn = setup_database();
        let repository = DepotRepository::new(&conn);

        let id = repository
            .create(&CreateDepotRequest {
                nom: "Dépôt A".to_string(),
                adresse: None,
                telephone: None,
                responsable: None,
            })
            .expect("Création impossible");

        repository
            .update(&UpdateDepotRequest {
                id,
                nom: "Dépôt B".to_string(),
                adresse: Some("Rabat".to_string()),
                telephone: Some("0611111111".to_string()),
                responsable: Some("Responsable Stock".to_string()),
            })
            .expect("Modification impossible");

        let depot = repository
            .find_by_id(id)
            .expect("Erreur de recherche")
            .expect("Dépôt introuvable");

        assert_eq!(depot.nom, "Dépôt B");
        assert_eq!(depot.adresse.as_deref(), Some("Rabat"));
    }

    #[test]
    fn toggle_active_changes_status() {
        let conn = setup_database();
        let repository = DepotRepository::new(&conn);

        let id = repository
            .create(&CreateDepotRequest {
                nom: "Dépôt Secondaire".to_string(),
                adresse: None,
                telephone: None,
                responsable: None,
            })
            .expect("Création impossible");

        let active = repository
            .toggle_active(id)
            .expect("Changement de statut impossible");

        assert!(!active);

        let depot = repository
            .find_by_id(id)
            .expect("Erreur de recherche")
            .expect("Dépôt introuvable");

        assert!(!depot.actif);
    }

    #[test]
    fn soft_delete_depot_without_dependencies() {
        let conn = setup_database();
        let repository = DepotRepository::new(&conn);

        let id = repository
            .create(&CreateDepotRequest {
                nom: "Dépôt Temporaire".to_string(),
                adresse: None,
                telephone: None,
                responsable: None,
            })
            .expect("Création impossible");

        repository
            .soft_delete(id)
            .expect("Suppression logique impossible");

        let depot = repository.find_by_id(id).expect("Erreur de recherche");

        assert!(depot.is_none());
    }

    #[test]
    fn soft_delete_is_blocked_when_stock_exists() {
        let conn = setup_database();
        let repository = DepotRepository::new(&conn);

        let id = repository
            .create(&CreateDepotRequest {
                nom: "Dépôt Avec Stock".to_string(),
                adresse: None,
                telephone: None,
                responsable: None,
            })
            .expect("Création impossible");

        conn.execute(
            "
            INSERT INTO stock_actuel (
                uuid,
                produit_id,
                depot_id,
                quantite
            )
            VALUES (?1, ?2, ?3, ?4)
            ",
            params![generate_uuid(), 1, id, 10.0],
        )
        .expect("Insertion stock impossible");

        let result = repository.soft_delete(id);

        assert!(result.is_err());
    }

    #[test]
    fn permanent_delete_depot_without_dependencies() {
        let conn = setup_database();
        let repository = DepotRepository::new(&conn);

        let id = repository
            .create(&CreateDepotRequest {
                nom: "Dépôt À Supprimer".to_string(),
                adresse: None,
                telephone: None,
                responsable: None,
            })
            .expect("Création impossible");

        repository
            .remove(id)
            .expect("Suppression définitive impossible");

        let depot = repository.find_by_id(id).expect("Erreur de recherche");

        assert!(depot.is_none());
    }

    #[test]
    fn search_filters_by_name() {
        let conn = setup_database();
        let repository = DepotRepository::new(&conn);

        repository
            .create(&CreateDepotRequest {
                nom: "Dépôt Casablanca".to_string(),
                adresse: Some("Casablanca".to_string()),
                telephone: None,
                responsable: None,
            })
            .expect("Création impossible");

        repository
            .create(&CreateDepotRequest {
                nom: "Dépôt Rabat".to_string(),
                adresse: Some("Rabat".to_string()),
                telephone: None,
                responsable: None,
            })
            .expect("Création impossible");

        let result = repository
            .search(&DepotFilter {
                search: Some("Casablanca".to_string()),
                actif: None,
                page: Some(1),
                page_size: Some(20),
            })
            .expect("Recherche impossible");

        assert_eq!(result.total, 1);
        assert_eq!(result.data[0].nom, "Dépôt Casablanca");
    }
}
