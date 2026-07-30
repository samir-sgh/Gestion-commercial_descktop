#![allow(dead_code)]

use rusqlite::{params, Connection, OptionalExtension};

use crate::models::{CreateUniteRequest, Unite, UniteFilter, UpdateUniteRequest};
use crate::utils::{generate_uuid, now};

use super::base_repository::{Page, Repository};

pub struct UniteRepository<'a> {
    conn: &'a Connection,
}

impl<'a> UniteRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Unite> {
        Ok(Unite {
            id: row.get(0)?,
            uuid: row.get(1)?,
            nom: row.get(2)?,
            abreviation: row.get(3)?,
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
                    FROM unites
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
                    FROM unites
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
                WHERE unite_id = ?1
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
                FROM unites
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let current_status = current_status.ok_or_else(|| "Unité introuvable".to_string())?;

        let new_status = if current_status == 1 { 0 } else { 1 };

        self.conn
            .execute(
                "
                UPDATE unites
                SET actif = ?1
                WHERE id = ?2
                  AND deleted_at IS NULL
                ",
                params![new_status, id],
            )
            .map_err(|e| e.to_string())?;

        Ok(new_status == 1)
    }

    pub fn search(&self, filter: &UniteFilter) -> Result<Page<Unite>, String> {
        let all_unites = self.find_all()?;

        let search = filter.search.as_deref().unwrap_or("").trim().to_lowercase();

        let filtered: Vec<Unite> = all_unites
            .into_iter()
            .filter(|unite| {
                let matches_search = search.is_empty()
                    || unite.nom.to_lowercase().contains(&search)
                    || unite
                        .abreviation
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search);

                let matches_active = match filter.actif {
                    Some(actif) => unite.actif == actif,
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

    pub fn find_active(&self) -> Result<Vec<Unite>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    abreviation,
                    actif,
                    created_at
                FROM unites
                WHERE actif = 1
                  AND deleted_at IS NULL
                ORDER BY nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut unites = Vec::new();

        for row in rows {
            unites.push(row.map_err(|e| e.to_string())?);
        }

        Ok(unites)
    }
}

impl<'a> Repository<Unite, CreateUniteRequest, UpdateUniteRequest> for UniteRepository<'a> {
    fn create(&self, data: &CreateUniteRequest) -> Result<i32, String> {
        if data.nom.trim().is_empty() {
            return Err("Le nom de l'unité est obligatoire".to_string());
        }

        if self.exists_by_name(&data.nom, None)? {
            return Err("Une unité avec ce nom existe déjà".to_string());
        }

        self.conn
            .execute(
                "
                INSERT INTO unites (
                    uuid,
                    nom,
                    abreviation,
                    actif,
                    created_at
                )
                VALUES (?1, ?2, ?3, 1, ?4)
                ",
                params![
                    generate_uuid(),
                    data.nom.trim(),
                    data.abreviation
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    fn update(&self, data: &UpdateUniteRequest) -> Result<(), String> {
        if data.id <= 0 {
            return Err("Unité invalide".to_string());
        }

        if data.nom.trim().is_empty() {
            return Err("Le nom de l'unité est obligatoire".to_string());
        }

        if self.find_by_id(data.id)?.is_none() {
            return Err("Unité introuvable".to_string());
        }

        if self.exists_by_name(&data.nom, Some(data.id))? {
            return Err("Une unité avec ce nom existe déjà".to_string());
        }

        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE unites
                SET
                    nom = ?1,
                    abreviation = ?2
                WHERE id = ?3
                  AND deleted_at IS NULL
                ",
                params![
                    data.nom.trim(),
                    data.abreviation
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.id,
                ],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Unité introuvable".to_string());
        }

        Ok(())
    }

    fn find_by_id(&self, id: i32) -> Result<Option<Unite>, String> {
        self.conn
            .query_row(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    abreviation,
                    actif,
                    created_at
                FROM unites
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                Self::map_row,
            )
            .optional()
            .map_err(|e| e.to_string())
    }

    fn find_all(&self) -> Result<Vec<Unite>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    id,
                    uuid,
                    nom,
                    abreviation,
                    actif,
                    created_at
                FROM unites
                WHERE deleted_at IS NULL
                ORDER BY nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut unites = Vec::new();

        for row in rows {
            unites.push(row.map_err(|e| e.to_string())?);
        }

        Ok(unites)
    }

    fn soft_delete(&self, id: i32) -> Result<(), String> {
        if self.has_products(id)? {
            return Err(
                "Impossible de supprimer cette unité car elle est utilisée par des produits"
                    .to_string(),
            );
        }

        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE unites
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
            return Err("Unité introuvable".to_string());
        }

        Ok(())
    }

    fn remove(&self, id: i32) -> Result<(), String> {
        if self.has_products(id)? {
            return Err(
                "Impossible de supprimer définitivement cette unité car elle est utilisée par des produits"
                    .to_string(),
            );
        }

        let affected_rows = self
            .conn
            .execute(
                "
                DELETE FROM unites
                WHERE id = ?1
                ",
                params![id],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Unité introuvable".to_string());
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

            CREATE TABLE unites (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uuid TEXT NOT NULL UNIQUE,
                nom TEXT NOT NULL,
                abreviation TEXT,
                actif INTEGER DEFAULT 1,
                deleted_at TEXT,
                deleted_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE produits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                unite_id INTEGER,
                deleted_at TEXT,
                FOREIGN KEY(unite_id) REFERENCES unites(id)
            );
            ",
        )
        .expect("Impossible de créer le schéma de test");

        conn
    }

    #[test]
    fn create_and_find_unite() {
        let conn = setup_database();
        let repository = UniteRepository::new(&conn);

        let id = repository
            .create(&CreateUniteRequest {
                nom: "Pièce".to_string(),
                abreviation: Some("Pcs".to_string()),
            })
            .expect("Création impossible");

        let unite = repository
            .find_by_id(id)
            .expect("Erreur de recherche")
            .expect("Unité introuvable");

        assert_eq!(unite.nom, "Pièce");
        assert_eq!(unite.abreviation.as_deref(), Some("Pcs"));
    }

    #[test]
    fn duplicate_name_is_rejected() {
        let conn = setup_database();
        let repository = UniteRepository::new(&conn);

        repository
            .create(&CreateUniteRequest {
                nom: "Kilogramme".to_string(),
                abreviation: Some("Kg".to_string()),
            })
            .expect("Création initiale impossible");

        let result = repository.create(&CreateUniteRequest {
            nom: "Kilogramme".to_string(),
            abreviation: Some("KG".to_string()),
        });

        assert!(result.is_err());
    }

    #[test]
    fn toggle_active_changes_status() {
        let conn = setup_database();
        let repository = UniteRepository::new(&conn);

        let id = repository
            .create(&CreateUniteRequest {
                nom: "Litre".to_string(),
                abreviation: Some("L".to_string()),
            })
            .expect("Création impossible");

        let active = repository
            .toggle_active(id)
            .expect("Changement de statut impossible");

        assert!(!active);
    }
}
