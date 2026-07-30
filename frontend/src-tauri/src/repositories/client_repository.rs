#![allow(dead_code)]

use rusqlite::{params, Connection, OptionalExtension};

use crate::models::{Client, ClientFilter, ClientNote, CreateClientRequest, UpdateClientRequest};
use crate::utils::{generate_uuid, now};

use super::base_repository::Page;

pub struct ClientRepository<'a> {
    conn: &'a Connection,
}

impl<'a> ClientRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Client> {
        Ok(Client {
            id: row.get(0)?,
            uuid: row.get(1)?,
            nom: row.get(2)?,
            prenom: row.get(3)?,
            email: row.get(4)?,
            telephone: row.get(5)?,
            adresse: row.get(6)?,
            ville: row.get(7)?,
            ice: row.get(8)?,
            r#type: row.get(9)?,
            actif: row.get::<_, i32>(10)? == 1,
            created_at: row.get(11)?,
            code_postal: row.get(12)?,
            pays: row.get(13)?,
            if_fiscal: row.get(14)?,
            rc: row.get(15)?,
            notes: row.get(16)?,
            limite_credit: row.get::<_, Option<f64>>(17)?.unwrap_or(0.0),
        })
    }

    fn map_note_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<ClientNote> {
        Ok(ClientNote {
            id: row.get(0)?,
            uuid: row.get(1)?,
            client_id: row.get(2)?,
            contenu: row.get(3)?,
            user_id: row.get(4)?,
            user_nom: row.get(5)?,
            user_prenom: row.get(6)?,
            created_at: row.get(7)?,
        })
    }

    const SELECT_ALL_COLUMNS: &'static str = "
        id, uuid, nom, prenom, email, telephone, adresse, ville,
        ice, type, actif, created_at,
        code_postal, pays, if_fiscal, rc, notes, limite_credit
    ";

    fn clean_opt_string(opt: &Option<String>) -> Option<String> {
        opt.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
    }

    pub fn search(&self, filter: &ClientFilter) -> Result<Page<Client>, String> {
        let all = self.find_all_raw()?;

        let search = filter.search.as_deref().unwrap_or("").trim().to_lowercase();

        let filtered: Vec<Client> = all
            .into_iter()
            .filter(|client| {
                let matches_search = search.is_empty()
                    || client.nom.to_lowercase().contains(&search)
                    || client
                        .prenom
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || client
                        .email
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || client
                        .telephone
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search)
                    || client
                        .ice
                        .as_deref()
                        .unwrap_or("")
                        .to_lowercase()
                        .contains(&search);

                let matches_type = match filter.r#type.as_deref() {
                    Some(t) => client.r#type == t,
                    None => true,
                };

                let matches_active = match filter.actif {
                    Some(a) => client.actif == a,
                    None => true,
                };

                matches_search && matches_type && matches_active
            })
            .collect();

        let total = filtered.len() as i32;
        let page = filter.page.unwrap_or(1).max(1);
        let page_size = filter.limit.unwrap_or(20).max(1);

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

    fn find_all_raw(&self) -> Result<Vec<Client>, String> {
        let mut stmt = self
            .conn
            .prepare(&format!(
                "
                SELECT {}
                FROM clients
                WHERE deleted_at IS NULL
                ORDER BY nom ASC
                ",
                Self::SELECT_ALL_COLUMNS
            ))
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut clients = Vec::new();

        for row in rows {
            clients.push(row.map_err(|e| e.to_string())?);
        }

        Ok(clients)
    }

    pub fn find_by_id(&self, id: i32) -> Result<Option<Client>, String> {
        self.conn
            .query_row(
                &format!(
                    "
                    SELECT {}
                    FROM clients
                    WHERE id = ?1
                      AND deleted_at IS NULL
                    ",
                    Self::SELECT_ALL_COLUMNS
                ),
                params![id],
                Self::map_row,
            )
            .optional()
            .map_err(|e| e.to_string())
    }

    pub fn create(&self, data: &CreateClientRequest) -> Result<i32, String> {
        if data.nom.trim().is_empty() {
            return Err("Le nom du client est obligatoire".to_string());
        }

        let r#type = data.r#type.as_deref().unwrap_or("PARTICULIER");
        let limite_credit = data.limite_credit.unwrap_or(0.0);

        self.conn
            .execute(
                "
                INSERT INTO clients (
                    uuid, nom, prenom, email, telephone, adresse, ville,
                    ice, type, actif, created_at,
                    code_postal, pays, if_fiscal, rc, notes, limite_credit
                )
                VALUES (
                    ?1, ?2, ?3, ?4, ?5, ?6, ?7,
                    ?8, ?9, 1, ?10,
                    ?11, ?12, ?13, ?14, ?15, ?16
                )
                ",
                params![
                    generate_uuid(),
                    data.nom.trim(),
                    Self::clean_opt_string(&data.prenom),
                    Self::clean_opt_string(&data.email),
                    Self::clean_opt_string(&data.telephone),
                    Self::clean_opt_string(&data.adresse),
                    Self::clean_opt_string(&data.ville),
                    Self::clean_opt_string(&data.ice),
                    r#type,
                    now(),
                    Self::clean_opt_string(&data.code_postal),
                    Self::clean_opt_string(&data.pays),
                    Self::clean_opt_string(&data.if_fiscal),
                    Self::clean_opt_string(&data.rc),
                    Self::clean_opt_string(&data.notes),
                    limite_credit,
                ],
            )
            .map_err(|e| e.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn update(&self, id: i32, data: &UpdateClientRequest) -> Result<(), String> {
        if data.nom.trim().is_empty() {
            return Err("Le nom du client est obligatoire".to_string());
        }

        let r#type = data.r#type.as_deref().unwrap_or("PARTICULIER");
        let limite_credit = data.limite_credit.unwrap_or(0.0);

        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE clients
                SET
                    nom = ?1,
                    prenom = ?2,
                    email = ?3,
                    telephone = ?4,
                    adresse = ?5,
                    ville = ?6,
                    ice = ?7,
                    type = ?8,
                    code_postal = ?9,
                    pays = ?10,
                    if_fiscal = ?11,
                    rc = ?12,
                    notes = ?13,
                    limite_credit = ?14
                WHERE id = ?15
                  AND deleted_at IS NULL
                ",
                params![
                    data.nom.trim(),
                    Self::clean_opt_string(&data.prenom),
                    Self::clean_opt_string(&data.email),
                    Self::clean_opt_string(&data.telephone),
                    Self::clean_opt_string(&data.adresse),
                    Self::clean_opt_string(&data.ville),
                    Self::clean_opt_string(&data.ice),
                    r#type,
                    Self::clean_opt_string(&data.code_postal),
                    Self::clean_opt_string(&data.pays),
                    Self::clean_opt_string(&data.if_fiscal),
                    Self::clean_opt_string(&data.rc),
                    Self::clean_opt_string(&data.notes),
                    limite_credit,
                    id,
                ],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Client introuvable".to_string());
        }

        Ok(())
    }

    pub fn soft_delete(&self, id: i32) -> Result<(), String> {
        let affected_rows = self
            .conn
            .execute(
                "
                UPDATE clients
                SET actif = 0
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Client introuvable".to_string());
        }

        Ok(())
    }

    pub fn set_active(&self, id: i32, actif: bool) -> Result<(), String> {
        let affected_rows = self
            .conn
            .execute(
                "UPDATE clients SET actif = ?1 WHERE id = ?2 AND deleted_at IS NULL",
                params![if actif { 1 } else { 0 }, id],
            )
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Client introuvable".to_string());
        }

        Ok(())
    }

    pub fn hard_delete(&self, id: i32) -> Result<(), String> {
        let has_devis: i64 = self
            .conn
            .query_row(
                "SELECT COUNT(*) FROM devis WHERE client_id = ?1",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        if has_devis > 0 {
            return Err(
                "Impossible de supprimer ce client car il est associé à des devis".to_string(),
            );
        }

        let has_factures: i64 = self
            .conn
            .query_row(
                "SELECT COUNT(*) FROM factures WHERE client_id = ?1",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        if has_factures > 0 {
            return Err(
                "Impossible de supprimer ce client car il est associé à des factures".to_string(),
            );
        }

        self.conn
            .execute("DELETE FROM client_notes WHERE client_id = ?1", params![id])
            .map_err(|e| e.to_string())?;

        let affected_rows = self
            .conn
            .execute("DELETE FROM clients WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;

        if affected_rows == 0 {
            return Err("Client introuvable".to_string());
        }

        Ok(())
    }

    pub fn toggle_active(&self, id: i32) -> Result<bool, String> {
        let current_status: Option<i32> = self
            .conn
            .query_row(
                "
                SELECT actif
                FROM clients
                WHERE id = ?1
                  AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let current_status = current_status.ok_or_else(|| "Client introuvable".to_string())?;

        let new_status = if current_status == 1 { 0 } else { 1 };

        self.conn
            .execute(
                "
                UPDATE clients
                SET actif = ?1
                WHERE id = ?2
                  AND deleted_at IS NULL
                ",
                params![new_status, id],
            )
            .map_err(|e| e.to_string())?;

        Ok(new_status == 1)
    }

    pub fn count_by_ice(&self, ice: &str, exclude_id: Option<i32>) -> Result<i64, String> {
        let trimmed = ice.trim();
        if trimmed.is_empty() {
            return Ok(0);
        }

        let count: i64 = match exclude_id {
            Some(id) => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM clients
                    WHERE TRIM(ice) = TRIM(?1)
                      AND id != ?2
                      AND deleted_at IS NULL
                    ",
                    params![trimmed, id],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,
            None => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM clients
                    WHERE TRIM(ice) = TRIM(?1)
                      AND deleted_at IS NULL
                    ",
                    params![trimmed],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,
        };

        Ok(count)
    }

    pub fn count_by_telephone(
        &self,
        telephone: &str,
        exclude_id: Option<i32>,
    ) -> Result<i64, String> {
        let trimmed = telephone.trim();
        if trimmed.is_empty() {
            return Ok(0);
        }

        let count: i64 = match exclude_id {
            Some(id) => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM clients
                    WHERE TRIM(telephone) = TRIM(?1)
                      AND id != ?2
                      AND deleted_at IS NULL
                    ",
                    params![trimmed, id],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,
            None => self
                .conn
                .query_row(
                    "
                    SELECT COUNT(*)
                    FROM clients
                    WHERE TRIM(telephone) = TRIM(?1)
                      AND deleted_at IS NULL
                    ",
                    params![trimmed],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?,
        };

        Ok(count)
    }

    pub fn get_notes(&self, client_id: i32) -> Result<Vec<ClientNote>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT cn.id, cn.uuid, cn.client_id, cn.contenu, cn.user_id,
                       u.nom, u.prenom, cn.created_at
                FROM client_notes
                LEFT JOIN users u ON u.id = cn.user_id
                WHERE cn.client_id = ?1
                ORDER BY cn.created_at DESC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![client_id], Self::map_note_row)
            .map_err(|e| e.to_string())?;

        let mut notes = Vec::new();

        for row in rows {
            notes.push(row.map_err(|e| e.to_string())?);
        }

        Ok(notes)
    }

    pub fn add_note(
        &self,
        client_id: i32,
        contenu: &str,
        user_id: Option<i32>,
    ) -> Result<i32, String> {
        if contenu.trim().is_empty() {
            return Err("Le contenu de la note est obligatoire".to_string());
        }

        self.conn
            .execute(
                "
                INSERT INTO client_notes (uuid, client_id, contenu, user_id, created_at)
                VALUES (?1, ?2, ?3, ?4, ?5)
                ",
                params![generate_uuid(), client_id, contenu.trim(), user_id, now()],
            )
            .map_err(|e| e.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn delete_note(&self, client_id: i32, note_id: i32) -> Result<(), String> {
        let affected = self
            .conn
            .execute(
                "
                DELETE FROM client_notes
                WHERE id = ?1 AND client_id = ?2
                ",
                params![note_id, client_id],
            )
            .map_err(|e| e.to_string())?;

        if affected == 0 {
            return Err("Note introuvable".to_string());
        }

        Ok(())
    }
}
