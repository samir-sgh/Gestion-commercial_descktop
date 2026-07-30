#![allow(dead_code)]

use rusqlite::{params, Connection, OptionalExtension};

use crate::models::{CreateMarqueRequest, Marque, MarqueFilter, UpdateMarqueRequest};
use crate::utils::{generate_uuid, now};

use super::base_repository::{Page, Repository};

pub struct MarqueRepository<'a> {
    conn: &'a Connection,
}

impl<'a> MarqueRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Marque> {
        Ok(Marque {
            id: row.get(0)?,
            uuid: row.get(1)?,
            nom: row.get(2)?,
            logo: row.get(3)?,
            actif: row.get::<_, i32>(4)? == 1,
            created_at: row.get(5)?,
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
                    FROM marques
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
                    FROM marques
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
                WHERE marque_id = ?1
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
                FROM marques
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let current_status = current_status.ok_or_else(|| "Marque introuvable".to_string())?;

        let new_status = if current_status == 1 { 0 } else { 1 };

        self.conn
            .execute(
                "
                UPDATE marques
                SET actif = ?1
                WHERE id = ?2
                  AND deleted_at IS NULL
                ",
                params![new_status, id],
            )
            .map_err(|e| e.to_string())?;

        Ok(new_status == 1)
    }

    pub fn search(&self, filter: &MarqueFilter) -> Result<Page<Marque>, String> {
        let all_marques = self.find_all()?;

        let search = filter.search.as_deref().unwrap_or("").trim().to_lowercase();

        let filtered: Vec<Marque> = all_marques
            .into_iter()
            .filter(|marque| {
                let matches_search =
                    search.is_empty() || marque.nom.to_lowercase().contains(&search);

                let matches_active = match filter.actif {
                    Some(actif) => marque.actif == actif,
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

    pub fn find_active(&self) -> Result<Vec<Marque>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    logo,
                    actif,
                    created_at
                FROM marques
                WHERE actif = 1
                  AND deleted_at IS NULL
                ORDER BY nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut marques = Vec::new();

        for row in rows {
            marques.push(row.map_err(|e| e.to_string())?);
        }

        Ok(marques)
    }
}

impl<'a> Repository<Marque, CreateMarqueRequest, UpdateMarqueRequest> for MarqueRepository<'a> {
    fn create(&self, data: &CreateMarqueRequest) -> Result<i32, String> {
        if data.nom.trim().is_empty() {
            return Err("Le nom de la marque est obligatoire".to_string());
        }

        if self.exists_by_name(&data.nom, None)? {
            return Err("Une marque avec ce nom existe déjà".to_string());
        }

        self.conn
            .execute(
                "
                INSERT INTO marques (
                    uuid,
                    nom,
                    logo,
                    actif,
                    created_at
                )
                VALUES (?1, ?2, ?3, 1, ?4)
                ",
                params![
                    generate_uuid(),
                    data.nom.trim(),
                    data.logo
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    fn update(&self, data: &UpdateMarqueRequest) -> Result<(), String> {
        if data.id <= 0 {
            return Err("Marque invalide".to_string());
        }

        if data.nom.trim().is_empty() {
            return Err("Le nom de la marque est obligatoire".to_string());
        }

        if self.find_by_id(data.id)?.is_none() {
            return Err("Marque introuvable".to_string());
        }

        if self.exists_by_name(&data.nom, Some(data.id))? {
            return Err("Une marque avec ce nom existe déjà".to_string());
        }

        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE marques
                SET
                    nom = ?1,
                    logo = ?2
                WHERE id = ?3
                  AND deleted_at IS NULL
                ",
                params![
                    data.nom.trim(),
                    data.logo
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.id,
                ],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Marque introuvable".to_string());
        }

        Ok(())
    }

    fn find_by_id(&self, id: i32) -> Result<Option<Marque>, String> {
        self.conn
            .query_row(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    logo,
                    actif,
                    created_at
                FROM marques
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                Self::map_row,
            )
            .optional()
            .map_err(|e| e.to_string())
    }

    fn find_all(&self) -> Result<Vec<Marque>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    logo,
                    actif,
                    created_at
                FROM marques
                WHERE deleted_at IS NULL
                ORDER BY nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut marques = Vec::new();

        for row in rows {
            marques.push(row.map_err(|e| e.to_string())?);
        }

        Ok(marques)
    }

    fn soft_delete(&self, id: i32) -> Result<(), String> {
        if self.has_products(id)? {
            return Err(
                "Impossible de supprimer cette marque car elle est utilisée par des produits"
                    .to_string(),
            );
        }

        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE marques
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
            return Err("Marque introuvable".to_string());
        }

        Ok(())
    }

    fn remove(&self, id: i32) -> Result<(), String> {
        if self.has_products(id)? {
            return Err(
                "Impossible de supprimer définitivement cette marque car elle est utilisée par des produits"
                    .to_string(),
            );
        }

        let affected_rows = self
            .conn
            .execute(
                "
                DELETE FROM marques
                WHERE id = ?1
                ",
                params![id],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Marque introuvable".to_string());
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

            CREATE TABLE marques (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uuid TEXT NOT NULL UNIQUE,
                nom TEXT NOT NULL UNIQUE,
                logo TEXT,
                actif INTEGER DEFAULT 1,
                deleted_at TEXT,
                deleted_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE produits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                marque_id INTEGER,
                deleted_at TEXT,
                FOREIGN KEY(marque_id) REFERENCES marques(id)
            );
            ",
        )
        .expect("Impossible de créer le schéma de test");

        conn
    }

    #[test]
    fn create_and_find_marque() {
        let conn = setup_database();
        let repository = MarqueRepository::new(&conn);

        let id = repository
            .create(&CreateMarqueRequest {
                nom: "Samsung".to_string(),
                logo: None,
            })
            .expect("Création impossible");

        let marque = repository
            .find_by_id(id)
            .expect("Erreur de recherche")
            .expect("Marque introuvable");

        assert_eq!(marque.nom, "Samsung");
        assert!(marque.actif);
    }

    #[test]
    fn duplicate_name_is_rejected() {
        let conn = setup_database();
        let repository = MarqueRepository::new(&conn);

        repository
            .create(&CreateMarqueRequest {
                nom: "HP".to_string(),
                logo: None,
            })
            .expect("Création initiale impossible");

        let result = repository.create(&CreateMarqueRequest {
            nom: "HP".to_string(),
            logo: None,
        });

        assert!(result.is_err());
    }

    #[test]
    fn toggle_active_changes_status() {
        let conn = setup_database();
        let repository = MarqueRepository::new(&conn);

        let id = repository
            .create(&CreateMarqueRequest {
                nom: "Dell".to_string(),
                logo: None,
            })
            .expect("Création impossible");

        let active = repository
            .toggle_active(id)
            .expect("Changement de statut impossible");

        assert!(!active);
    }
}
