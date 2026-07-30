#![allow(dead_code)]

use rusqlite::{params, Connection, OptionalExtension};

use crate::models::{Categorie, CategorieFilter, CreateCategorieRequest, UpdateCategorieRequest};
use crate::utils::{generate_uuid, now};

use super::base_repository::{Page, Repository};

pub struct CategorieRepository<'a> {
    conn: &'a Connection,
}

impl<'a> CategorieRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Categorie> {
        Ok(Categorie {
            id: row.get(0)?,
            uuid: row.get(1)?,
            nom: row.get(2)?,
            description: row.get(3)?,
            parent_id: row.get(4)?,
            parent_nom: row.get(5)?,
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
                    FROM categories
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
                    FROM categories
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

    pub fn parent_exists(&self, parent_id: i32) -> Result<bool, String> {
        let count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM categories
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![parent_id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        Ok(count > 0)
    }

    pub fn has_children(&self, id: i32) -> Result<bool, String> {
        let count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM categories
                WHERE parent_id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        Ok(count > 0)
    }

    pub fn has_products(&self, id: i32) -> Result<bool, String> {
        let count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM produits
                WHERE categorie_id = ?1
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
                FROM categories
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let current_status = current_status.ok_or_else(|| "Catégorie introuvable".to_string())?;

        let new_status = if current_status == 1 { 0 } else { 1 };

        self.conn
            .execute(
                "
                UPDATE categories
                SET actif = ?1
                WHERE id = ?2
                  AND deleted_at IS NULL
                ",
                params![new_status, id],
            )
            .map_err(|e| e.to_string())?;

        Ok(new_status == 1)
    }

    pub fn search(&self, filter: &CategorieFilter) -> Result<Page<Categorie>, String> {
        let all_categories = self.find_all()?;

        let search = filter.search.as_deref().unwrap_or("").trim().to_lowercase();

        let filtered: Vec<Categorie> = all_categories
            .into_iter()
            .filter(|categorie| {
                let matches_search = search.is_empty()
                    || categorie.nom.to_lowercase().contains(&search)
                    || categorie
                        .description
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || categorie
                        .parent_nom
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search);

                let matches_parent = match filter.parent_id {
                    Some(parent_id) => categorie.parent_id == Some(parent_id),
                    None => true,
                };

                let matches_active = match filter.actif {
                    Some(actif) => categorie.actif == actif,
                    None => true,
                };

                matches_search && matches_parent && matches_active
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

    pub fn find_root_categories(&self) -> Result<Vec<Categorie>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    c.id,
                    c.uuid,
                    c.nom,
                    c.description,
                    c.parent_id,
                    parent.nom AS parent_nom,
                    c.actif,
                    c.created_at
                FROM categories c
                LEFT JOIN categories parent ON parent.id = c.parent_id
                WHERE c.parent_id IS NULL
                  AND c.deleted_at IS NULL
                ORDER BY c.nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut categories = Vec::new();

        for row in rows {
            categories.push(row.map_err(|e| e.to_string())?);
        }

        Ok(categories)
    }

    pub fn find_children(&self, parent_id: i32) -> Result<Vec<Categorie>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    c.id,
                    c.uuid,
                    c.nom,
                    c.description,
                    c.parent_id,
                    parent.nom AS parent_nom,
                    c.actif,
                    c.created_at
                FROM categories c
                LEFT JOIN categories parent ON parent.id = c.parent_id
                WHERE c.parent_id = ?1
                  AND c.deleted_at IS NULL
                ORDER BY c.nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![parent_id], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut categories = Vec::new();

        for row in rows {
            categories.push(row.map_err(|e| e.to_string())?);
        }

        Ok(categories)
    }
}

impl<'a> Repository<Categorie, CreateCategorieRequest, UpdateCategorieRequest>
    for CategorieRepository<'a>
{
    fn create(&self, data: &CreateCategorieRequest) -> Result<i32, String> {
        if self.exists_by_name(&data.nom, None)? {
            return Err("Une catégorie avec ce nom existe déjà".to_string());
        }

        if let Some(parent_id) = data.parent_id {
            if !self.parent_exists(parent_id)? {
                return Err("La catégorie parente est introuvable".to_string());
            }
        }

        self.conn
            .execute(
                "
                INSERT INTO categories (
                    uuid,
                    nom,
                    description,
                    parent_id,
                    actif,
                    created_at
                )
                VALUES (?1, ?2, ?3, ?4, 1, ?5)
                ",
                params![
                    generate_uuid(),
                    data.nom.trim(),
                    data.description
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.parent_id,
                    now(),
                ],
            )
            .map_err(|e| e.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    fn update(&self, data: &UpdateCategorieRequest) -> Result<(), String> {
        if data.id <= 0 {
            return Err("Catégorie invalide".to_string());
        }

        if self.find_by_id(data.id)?.is_none() {
            return Err("Catégorie introuvable".to_string());
        }

        if self.exists_by_name(&data.nom, Some(data.id))? {
            return Err("Une catégorie avec ce nom existe déjà".to_string());
        }

        if data.parent_id == Some(data.id) {
            return Err("Une catégorie ne peut pas être sa propre catégorie parente".to_string());
        }

        if let Some(parent_id) = data.parent_id {
            if !self.parent_exists(parent_id)? {
                return Err("La catégorie parente est introuvable".to_string());
            }
        }

        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE categories
                SET
                    nom = ?1,
                    description = ?2,
                    parent_id = ?3
                WHERE id = ?4
                  AND deleted_at IS NULL
                ",
                params![
                    data.nom.trim(),
                    data.description
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    data.parent_id,
                    data.id,
                ],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Catégorie introuvable".to_string());
        }

        Ok(())
    }

    fn find_by_id(&self, id: i32) -> Result<Option<Categorie>, String> {
        self.conn
            .query_row(
                "
                SELECT
                    c.id,
                    c.uuid,
                    c.nom,
                    c.description,
                    c.parent_id,
                    parent.nom AS parent_nom,
                    c.actif,
                    c.created_at
                FROM categories c
                LEFT JOIN categories parent ON parent.id = c.parent_id
                WHERE c.id = ?1
                  AND c.deleted_at IS NULL
                ",
                params![id],
                Self::map_row,
            )
            .optional()
            .map_err(|e| e.to_string())
    }

    fn find_all(&self) -> Result<Vec<Categorie>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    c.id,
                    c.uuid,
                    c.nom,
                    c.description,
                    c.parent_id,
                    parent.nom AS parent_nom,
                    c.actif,
                    c.created_at
                FROM categories c
                LEFT JOIN categories parent ON parent.id = c.parent_id
                WHERE c.deleted_at IS NULL
                ORDER BY c.nom ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut categories = Vec::new();

        for row in rows {
            categories.push(row.map_err(|e| e.to_string())?);
        }

        Ok(categories)
    }

    fn soft_delete(&self, id: i32) -> Result<(), String> {
        if self.has_children(id)? {
            return Err(
                "Impossible de supprimer cette catégorie car elle contient des sous-catégories"
                    .to_string(),
            );
        }

        if self.has_products(id)? {
            return Err(
                "Impossible de supprimer cette catégorie car elle est utilisée par des produits"
                    .to_string(),
            );
        }

        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE categories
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
            return Err("Catégorie introuvable".to_string());
        }

        Ok(())
    }

    fn remove(&self, id: i32) -> Result<(), String> {
        if self.has_children(id)? {
            return Err(
                "Impossible de supprimer définitivement cette catégorie car elle contient des sous-catégories"
                    .to_string(),
            );
        }

        if self.has_products(id)? {
            return Err(
                "Impossible de supprimer définitivement cette catégorie car elle est utilisée par des produits"
                    .to_string(),
            );
        }

        let affected_rows = self
            .conn
            .execute(
                "
                DELETE FROM categories
                WHERE id = ?1
                ",
                params![id],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Catégorie introuvable".to_string());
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

            CREATE TABLE categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                uuid TEXT NOT NULL UNIQUE,
                nom TEXT NOT NULL UNIQUE,
                description TEXT,
                parent_id INTEGER,
                actif INTEGER DEFAULT 1,
                deleted_at TEXT,
                deleted_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(parent_id) REFERENCES categories(id)
            );

            CREATE TABLE produits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                categorie_id INTEGER,
                deleted_at TEXT,
                FOREIGN KEY(categorie_id) REFERENCES categories(id)
            );
            ",
        )
        .expect("Impossible de créer le schéma de test");

        conn
    }

    #[test]
    fn create_and_find_category() {
        let conn = setup_database();
        let repository = CategorieRepository::new(&conn);

        let id = repository
            .create(&CreateCategorieRequest {
                nom: "Informatique".to_string(),
                description: Some("Matériel informatique".to_string()),
                parent_id: None,
            })
            .expect("Création impossible");

        let category = repository
            .find_by_id(id)
            .expect("Erreur de recherche")
            .expect("Catégorie introuvable");

        assert_eq!(category.nom, "Informatique");
        assert!(category.actif);
    }

    #[test]
    fn duplicate_name_is_rejected() {
        let conn = setup_database();
        let repository = CategorieRepository::new(&conn);

        repository
            .create(&CreateCategorieRequest {
                nom: "Accessoires".to_string(),
                description: None,
                parent_id: None,
            })
            .expect("Création initiale impossible");

        let result = repository.create(&CreateCategorieRequest {
            nom: "Accessoires".to_string(),
            description: None,
            parent_id: None,
        });

        assert!(result.is_err());
    }

    #[test]
    fn category_cannot_be_its_own_parent() {
        let conn = setup_database();
        let repository = CategorieRepository::new(&conn);

        let id = repository
            .create(&CreateCategorieRequest {
                nom: "Téléphonie".to_string(),
                description: None,
                parent_id: None,
            })
            .expect("Création impossible");

        let result = repository.update(&UpdateCategorieRequest {
            id,
            nom: "Téléphonie".to_string(),
            description: None,
            parent_id: Some(id),
        });

        assert!(result.is_err());
    }
}
