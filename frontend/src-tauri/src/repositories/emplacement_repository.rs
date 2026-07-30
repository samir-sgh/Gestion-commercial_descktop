use rusqlite::{params, Connection, OptionalExtension};

use crate::{
    models::{
        CreateDepotEmplacementRequest, DepotEmplacement, DepotEmplacementFilter,
        UpdateDepotEmplacementRequest,
    },
    utils::{generate_uuid, now},
};

pub struct EmplacementRepository<'a> {
    conn: &'a Connection,
}

impl<'a> EmplacementRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn normalize_type(value: Option<&str>) -> String {
        value
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .unwrap_or("EMPLACEMENT")
            .to_uppercase()
    }

    fn depot_exists(&self, depot_id: i32) -> Result<bool, String> {
        self.conn
            .query_row(
                "
                SELECT EXISTS(
                    SELECT 1 FROM depots
                    WHERE id = ?1 AND actif = 1 AND deleted_at IS NULL
                )
                ",
                params![depot_id],
                |row| row.get::<_, i64>(0),
            )
            .map(|value| value == 1)
            .map_err(|error| error.to_string())
    }

    fn parent_valid(&self, parent_id: Option<i32>, depot_id: i32) -> Result<bool, String> {
        let Some(parent_id) = parent_id else {
            return Ok(true);
        };

        self.conn
            .query_row(
                "
                SELECT EXISTS(
                    SELECT 1 FROM depot_emplacements
                    WHERE id = ?1 AND depot_id = ?2 AND deleted_at IS NULL
                )
                ",
                params![parent_id, depot_id],
                |row| row.get::<_, i64>(0),
            )
            .map(|value| value == 1)
            .map_err(|error| error.to_string())
    }

    fn code_exists(
        &self,
        depot_id: i32,
        code: &str,
        exclude_id: Option<i32>,
    ) -> Result<bool, String> {
        let count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*)
                FROM depot_emplacements
                WHERE depot_id = ?1
                  AND LOWER(TRIM(code)) = LOWER(TRIM(?2))
                  AND deleted_at IS NULL
                  AND (?3 IS NULL OR id != ?3)
                ",
                params![depot_id, code, exclude_id],
                |row| row.get(0),
            )
            .map_err(|error| error.to_string())?;

        Ok(count > 0)
    }

    pub fn list(&self, filter: &DepotEmplacementFilter) -> Result<Vec<DepotEmplacement>, String> {
        let search = filter
            .search
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(|value| format!("%{}%", value.to_lowercase()));

        let mut statement = self
            .conn
            .prepare(
                "
                SELECT
                    e.id,
                    e.uuid,
                    e.depot_id,
                    d.nom AS depot_nom,
                    e.parent_id,
                    parent.code AS parent_code,
                    e.code,
                    e.nom,
                    e.type,
                    e.actif,
                    e.created_at
                FROM depot_emplacements e
                INNER JOIN depots d ON d.id = e.depot_id
                LEFT JOIN depot_emplacements parent ON parent.id = e.parent_id
                WHERE e.deleted_at IS NULL
                  AND (?1 IS NULL OR e.depot_id = ?1)
                  AND (?2 IS NULL OR LOWER(e.code) LIKE ?2 OR LOWER(e.nom) LIKE ?2)
                  AND (?3 IS NULL OR e.actif = ?3)
                ORDER BY d.nom ASC, e.code ASC
                ",
            )
            .map_err(|error| error.to_string())?;

        let rows = statement
            .query_map(
                params![
                    filter.depot_id,
                    search,
                    filter.actif.map(|value| if value { 1 } else { 0 }),
                ],
                |row| {
                    Ok(DepotEmplacement {
                        id: row.get(0)?,
                        uuid: row.get(1)?,
                        depot_id: row.get(2)?,
                        depot_nom: row.get(3)?,
                        parent_id: row.get(4)?,
                        parent_code: row.get(5)?,
                        code: row.get(6)?,
                        nom: row.get(7)?,
                        r#type: row.get(8)?,
                        actif: row.get::<_, i64>(9)? == 1,
                        created_at: row.get(10)?,
                    })
                },
            )
            .map_err(|error| error.to_string())?;

        let mut result = Vec::new();
        for row in rows {
            result.push(row.map_err(|error| error.to_string())?);
        }

        Ok(result)
    }

    pub fn create(&self, data: &CreateDepotEmplacementRequest) -> Result<i32, String> {
        let code = data.code.trim();
        let nom = data.nom.trim();

        if data.depot_id <= 0 || code.is_empty() || nom.is_empty() {
            return Err("Dépôt, code et nom sont obligatoires".to_string());
        }

        if !self.depot_exists(data.depot_id)? {
            return Err("Dépôt introuvable ou inactif".to_string());
        }

        if !self.parent_valid(data.parent_id, data.depot_id)? {
            return Err("Emplacement parent invalide pour ce dépôt".to_string());
        }

        if self.code_exists(data.depot_id, code, None)? {
            return Err("Ce code d'emplacement existe déjà dans ce dépôt".to_string());
        }

        self.conn
            .execute(
                "
                INSERT INTO depot_emplacements (
                    uuid, depot_id, parent_id, code, nom, type, actif, created_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, ?7)
                ",
                params![
                    generate_uuid(),
                    data.depot_id,
                    data.parent_id,
                    code,
                    nom,
                    Self::normalize_type(data.r#type.as_deref()),
                    now(),
                ],
            )
            .map_err(|error| error.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn update(&self, data: &UpdateDepotEmplacementRequest) -> Result<(), String> {
        let code = data.code.trim();
        let nom = data.nom.trim();

        if data.id <= 0 || data.depot_id <= 0 || code.is_empty() || nom.is_empty() {
            return Err("Dépôt, code et nom sont obligatoires".to_string());
        }

        if data.parent_id == Some(data.id) {
            return Err("Un emplacement ne peut pas être son propre parent".to_string());
        }

        if !self.depot_exists(data.depot_id)? {
            return Err("Dépôt introuvable ou inactif".to_string());
        }

        if !self.parent_valid(data.parent_id, data.depot_id)? {
            return Err("Emplacement parent invalide pour ce dépôt".to_string());
        }

        if self.code_exists(data.depot_id, code, Some(data.id))? {
            return Err("Ce code d'emplacement existe déjà dans ce dépôt".to_string());
        }

        self.conn
            .execute(
                "
                UPDATE depot_emplacements
                SET depot_id = ?1,
                    parent_id = ?2,
                    code = ?3,
                    nom = ?4,
                    type = ?5,
                    actif = ?6
                WHERE id = ?7 AND deleted_at IS NULL
                ",
                params![
                    data.depot_id,
                    data.parent_id,
                    code,
                    nom,
                    Self::normalize_type(data.r#type.as_deref()),
                    if data.actif { 1 } else { 0 },
                    data.id,
                ],
            )
            .map_err(|error| error.to_string())?;

        Ok(())
    }

    pub fn delete(&self, id: i32) -> Result<(), String> {
        let children_count: i64 = self
            .conn
            .query_row(
                "
                SELECT COUNT(*) FROM depot_emplacements
                WHERE parent_id = ?1 AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|error| error.to_string())?
            .unwrap_or(0);

        if children_count > 0 {
            return Err(
                "Impossible de supprimer un emplacement qui contient des sous-emplacements"
                    .to_string(),
            );
        }

        self.conn
            .execute(
                "
                UPDATE depot_emplacements
                SET deleted_at = ?1, actif = 0
                WHERE id = ?2 AND deleted_at IS NULL
                ",
                params![now(), id],
            )
            .map_err(|error| error.to_string())?;

        Ok(())
    }
}
