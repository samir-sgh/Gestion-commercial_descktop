use rusqlite::{params, Connection};
use serde::Deserialize;

use crate::utils::{generate_uuid, now};

#[derive(Debug, Deserialize)]
pub struct CreateNotificationRequest {
    pub user_id: Option<i32>,
    pub r#type: String,
    pub titre: String,
    pub message: Option<String>,
    pub module: Option<String>,
    pub entity_id: Option<i32>,
}

#[derive(Debug, Deserialize)]
pub struct SendMessageRequest {
    pub expediteur_id: i32,
    pub destinataire_id: i32,
    pub sujet: String,
    pub contenu: String,
}

pub struct NotificationRepository<'a> {
    conn: &'a Connection,
}

impl<'a> NotificationRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    pub fn center(&self, user_id: Option<i32>) -> Result<serde_json::Value, String> {
        Ok(serde_json::json!({
            "notifications": self.list_notifications(user_id)?,
            "messages": self.list_messages(user_id)?,
            "alertes_stock": self.stock_alerts()?,
            "alertes_impayes": self.unpaid_alerts()?,
            "alertes_echeances": self.deadline_alerts()?,
        }))
    }

    pub fn create_notification(&self, request: &CreateNotificationRequest) -> Result<i32, String> {
        if request.titre.trim().is_empty() {
            return Err("Titre notification obligatoire".to_string());
        }
        self.conn.execute(
            "INSERT INTO notifications (uuid, user_id, type, titre, message, module, entity_id, lu, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, ?8)",
            params![generate_uuid(), request.user_id.filter(|id| *id > 0), request.r#type.trim().to_uppercase(), request.titre.trim(), clean(&request.message), clean(&request.module), request.entity_id.filter(|id| *id > 0), now()],
        ).map_err(|error| error.to_string())?;
        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn mark_notification_read(&self, id: i32) -> Result<(), String> {
        self.conn
            .execute(
                "UPDATE notifications SET lu = 1, read_at = ?1 WHERE id = ?2",
                params![now(), id],
            )
            .map_err(|error| error.to_string())?;
        Ok(())
    }

    pub fn send_message(&self, request: &SendMessageRequest) -> Result<i32, String> {
        if request.expediteur_id <= 0
            || request.destinataire_id <= 0
            || request.sujet.trim().is_empty()
            || request.contenu.trim().is_empty()
        {
            return Err("Expéditeur, destinataire, sujet et contenu sont obligatoires".to_string());
        }
        self.conn.execute(
            "INSERT INTO messages_internes (uuid, expediteur_id, destinataire_id, sujet, contenu, lu, created_at) VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6)",
            params![generate_uuid(), request.expediteur_id, request.destinataire_id, request.sujet.trim(), request.contenu.trim(), now()],
        ).map_err(|error| error.to_string())?;
        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn mark_message_read(&self, id: i32) -> Result<(), String> {
        self.conn
            .execute(
                "UPDATE messages_internes SET lu = 1, read_at = ?1 WHERE id = ?2",
                params![now(), id],
            )
            .map_err(|error| error.to_string())?;
        Ok(())
    }

    fn list_notifications(&self, user_id: Option<i32>) -> Result<Vec<serde_json::Value>, String> {
        let (sql, bind_user) = if user_id.filter(|id| *id > 0).is_some() {
            ("SELECT id, user_id, type, titre, message, module, entity_id, lu, created_at FROM notifications WHERE user_id IS NULL OR user_id = ?1 ORDER BY created_at DESC, id DESC LIMIT 100", true)
        } else {
            ("SELECT id, user_id, type, titre, message, module, entity_id, lu, created_at FROM notifications ORDER BY created_at DESC, id DESC LIMIT 100", false)
        };
        let mut stmt = self.conn.prepare(sql).map_err(|error| error.to_string())?;
        let mut data = Vec::new();
        if bind_user {
            let rows = stmt
                .query_map(params![user_id.unwrap_or(0)], notification_json)
                .map_err(|error| error.to_string())?;
            for row in rows {
                data.push(row.map_err(|error| error.to_string())?);
            }
        } else {
            let rows = stmt
                .query_map([], notification_json)
                .map_err(|error| error.to_string())?;
            for row in rows {
                data.push(row.map_err(|error| error.to_string())?);
            }
        }
        Ok(data)
    }

    fn list_messages(&self, user_id: Option<i32>) -> Result<Vec<serde_json::Value>, String> {
        let user_id = user_id.unwrap_or(0);
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT m.id, m.expediteur_id, ue.nom, ue.prenom, m.destinataire_id, ud.nom, ud.prenom,
                   m.sujet, m.contenu, m.lu, m.created_at
            FROM messages_internes m
            INNER JOIN users ue ON ue.id = m.expediteur_id
            INNER JOIN users ud ON ud.id = m.destinataire_id
            WHERE ?1 <= 0 OR m.destinataire_id = ?1 OR m.expediteur_id = ?1
            ORDER BY m.created_at DESC, m.id DESC
            LIMIT 100
            ",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map(params![user_id], |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i32>(0)?,
                    "expediteur_id": row.get::<_, i32>(1)?,
                    "expediteur_nom": full_name(row.get(2)?, row.get(3)?),
                    "destinataire_id": row.get::<_, i32>(4)?,
                    "destinataire_nom": full_name(row.get(5)?, row.get(6)?),
                    "sujet": row.get::<_, String>(7)?,
                    "contenu": row.get::<_, String>(8)?,
                    "lu": row.get::<_, i64>(9)? == 1,
                    "created_at": row.get::<_, Option<String>>(10)?,
                }))
            })
            .map_err(|error| error.to_string())?;
        collect(rows)
    }

    fn stock_alerts(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self.conn.prepare(
            "SELECT id, reference, nom, quantite, seuil_min FROM produits WHERE deleted_at IS NULL AND actif = 1 AND seuil_min > 0 AND quantite <= seuil_min ORDER BY quantite ASC LIMIT 100",
        ).map_err(|error| error.to_string())?;
        let rows = stmt.query_map([], |row| Ok(serde_json::json!({
            "id": row.get::<_, i32>(0)?, "reference": row.get::<_, String>(1)?, "nom": row.get::<_, String>(2)?,
            "quantite": row.get::<_, f64>(3)?, "seuil_min": row.get::<_, f64>(4)?,
        }))).map_err(|error| error.to_string())?;
        collect(rows)
    }

    fn unpaid_alerts(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT f.id, f.numero, f.date_echeance, f.solde_restant, c.nom, c.prenom
            FROM factures f
            INNER JOIN clients c ON c.id = f.client_id
            WHERE f.deleted_at IS NULL AND f.solde_restant > 0
            ORDER BY f.date_echeance ASC, f.id DESC
            LIMIT 100
            ",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt.query_map([], |row| Ok(serde_json::json!({
            "id": row.get::<_, i32>(0)?, "numero": row.get::<_, String>(1)?,
            "date_echeance": row.get::<_, Option<String>>(2)?, "solde_restant": row.get::<_, f64>(3)?,
            "client_nom": full_name(row.get(4)?, row.get(5)?),
        }))).map_err(|error| error.to_string())?;
        collect(rows)
    }

    fn deadline_alerts(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT e.id, e.titre, e.type, e.date_echeance, e.statut, c.nom, c.prenom
            FROM crm_echeances e
            INNER JOIN clients c ON c.id = e.client_id
            WHERE e.statut != 'TERMINEE'
            ORDER BY e.date_echeance ASC, e.id DESC
            LIMIT 100
            ",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt.query_map([], |row| Ok(serde_json::json!({
            "id": row.get::<_, i32>(0)?, "titre": row.get::<_, String>(1)?, "type": row.get::<_, String>(2)?,
            "date_echeance": row.get::<_, Option<String>>(3)?, "statut": row.get::<_, String>(4)?,
            "client_nom": full_name(row.get(5)?, row.get(6)?),
        }))).map_err(|error| error.to_string())?;
        collect(rows)
    }
}

fn clean(value: &Option<String>) -> Option<String> {
    value
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string)
}

fn full_name(nom: Option<String>, prenom: Option<String>) -> String {
    [nom, prenom]
        .into_iter()
        .flatten()
        .collect::<Vec<_>>()
        .join(" ")
}

fn notification_json(row: &rusqlite::Row<'_>) -> rusqlite::Result<serde_json::Value> {
    Ok(serde_json::json!({
        "id": row.get::<_, i32>(0)?, "user_id": row.get::<_, Option<i32>>(1)?, "type": row.get::<_, String>(2)?,
        "titre": row.get::<_, String>(3)?, "message": row.get::<_, Option<String>>(4)?, "module": row.get::<_, Option<String>>(5)?,
        "entity_id": row.get::<_, Option<i32>>(6)?, "lu": row.get::<_, i64>(7)? == 1, "created_at": row.get::<_, Option<String>>(8)?,
    }))
}

fn collect<T>(rows: rusqlite::MappedRows<'_, T>) -> Result<Vec<serde_json::Value>, String>
where
    T: FnMut(&rusqlite::Row<'_>) -> rusqlite::Result<serde_json::Value>,
{
    let mut data = Vec::new();
    for row in rows {
        data.push(row.map_err(|error| error.to_string())?);
    }
    Ok(data)
}
