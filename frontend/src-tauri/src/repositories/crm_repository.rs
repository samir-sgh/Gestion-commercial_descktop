use rusqlite::{params, Connection};
use serde::Deserialize;

use crate::utils::{generate_uuid, now};

#[derive(Debug, Deserialize)]
pub struct CreateRelanceRequest {
    pub client_id: i32,
    pub r#type: String,
    pub sujet: String,
    pub date_prevue: Option<String>,
    pub responsable: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CloseRelanceRequest {
    pub id: i32,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateEcheanceRequest {
    pub client_id: i32,
    pub titre: String,
    pub r#type: String,
    pub date_echeance: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateOpportuniteRequest {
    pub client_id: i32,
    pub titre: String,
    pub etape: String,
    pub montant_estime: f64,
    pub probabilite: f64,
    pub date_cloture_prevue: Option<String>,
    pub source: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateOpportuniteStatutRequest {
    pub id: i32,
    pub statut: String,
    pub etape: Option<String>,
}

pub struct CrmRepository<'a> {
    conn: &'a Connection,
}

impl<'a> CrmRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    pub fn list_relances(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT r.id, r.client_id, c.nom, c.prenom, r.type, r.sujet, r.statut,
                   r.date_prevue, r.date_realisation, r.responsable, r.notes, r.created_at
            FROM crm_relances r
            INNER JOIN clients c ON c.id = r.client_id
            ORDER BY COALESCE(r.date_prevue, r.created_at) DESC, r.id DESC
            ",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map([], relance_json)
            .map_err(|error| error.to_string())?;
        collect(rows)
    }

    pub fn create_relance(&self, request: &CreateRelanceRequest) -> Result<i32, String> {
        if request.client_id <= 0 || request.sujet.trim().is_empty() {
            return Err("Client et sujet relance obligatoires".to_string());
        }
        self.conn.execute(
            "INSERT INTO crm_relances (uuid, client_id, type, sujet, statut, date_prevue, responsable, notes, created_at) VALUES (?1, ?2, ?3, ?4, 'A_FAIRE', ?5, ?6, ?7, ?8)",
            params![generate_uuid(), request.client_id, request.r#type.trim().to_uppercase(), request.sujet.trim(), clean(&request.date_prevue), clean(&request.responsable), clean(&request.notes), now()],
        ).map_err(|error| error.to_string())?;
        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn close_relance(&self, request: &CloseRelanceRequest) -> Result<(), String> {
        let updated = self.conn.execute(
            "UPDATE crm_relances SET statut = 'TERMINEE', date_realisation = ?1, notes = COALESCE(?2, notes) WHERE id = ?3",
            params![now(), clean(&request.notes), request.id],
        ).map_err(|error| error.to_string())?;
        if updated == 0 {
            return Err("Relance introuvable".to_string());
        }
        Ok(())
    }

    pub fn list_echeances(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT e.id, e.client_id, c.nom, c.prenom, e.titre, e.type, e.statut,
                   e.date_echeance, e.notes, e.created_at
            FROM crm_echeances e
            INNER JOIN clients c ON c.id = e.client_id
            ORDER BY COALESCE(e.date_echeance, e.created_at) DESC, e.id DESC
            ",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map([], echeance_json)
            .map_err(|error| error.to_string())?;
        collect(rows)
    }

    pub fn create_echeance(&self, request: &CreateEcheanceRequest) -> Result<i32, String> {
        if request.client_id <= 0 || request.titre.trim().is_empty() {
            return Err("Client et titre échéance obligatoires".to_string());
        }
        self.conn.execute(
            "INSERT INTO crm_echeances (uuid, client_id, titre, type, statut, date_echeance, notes, created_at) VALUES (?1, ?2, ?3, ?4, 'A_FAIRE', ?5, ?6, ?7)",
            params![generate_uuid(), request.client_id, request.titre.trim(), request.r#type.trim().to_uppercase(), clean(&request.date_echeance), clean(&request.notes), now()],
        ).map_err(|error| error.to_string())?;
        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn list_opportunites(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT o.id, o.client_id, c.nom, c.prenom, o.titre, o.etape, o.statut,
                   o.montant_estime, o.probabilite, o.date_cloture_prevue, o.source,
                   o.notes, o.created_at, o.closed_at
            FROM crm_opportunites o
            INNER JOIN clients c ON c.id = o.client_id
            ORDER BY o.created_at DESC, o.id DESC
            ",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map([], opportunite_json)
            .map_err(|error| error.to_string())?;
        collect(rows)
    }

    pub fn create_opportunite(&self, request: &CreateOpportuniteRequest) -> Result<i32, String> {
        if request.client_id <= 0 || request.titre.trim().is_empty() {
            return Err("Client et titre opportunité obligatoires".to_string());
        }
        self.conn.execute(
            "INSERT INTO crm_opportunites (uuid, client_id, titre, etape, statut, montant_estime, probabilite, date_cloture_prevue, source, notes, created_at) VALUES (?1, ?2, ?3, ?4, 'OUVERTE', ?5, ?6, ?7, ?8, ?9, ?10)",
            params![generate_uuid(), request.client_id, request.titre.trim(), request.etape.trim().to_uppercase(), request.montant_estime.max(0.0), request.probabilite.clamp(0.0, 100.0), clean(&request.date_cloture_prevue), clean(&request.source), clean(&request.notes), now()],
        ).map_err(|error| error.to_string())?;
        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn update_opportunite_statut(
        &self,
        request: &UpdateOpportuniteStatutRequest,
    ) -> Result<(), String> {
        let statut = request.statut.trim().to_uppercase();
        let closed_at = if matches!(statut.as_str(), "GAGNEE" | "PERDUE" | "ANNULEE") {
            Some(now())
        } else {
            None
        };
        let updated = self.conn.execute(
            "UPDATE crm_opportunites SET statut = ?1, etape = COALESCE(?2, etape), closed_at = ?3 WHERE id = ?4",
            params![statut, clean(&request.etape).map(|v| v.to_uppercase()), closed_at, request.id],
        ).map_err(|error| error.to_string())?;
        if updated == 0 {
            return Err("Opportunité introuvable".to_string());
        }
        Ok(())
    }

    pub fn client_history(&self, client_id: i32) -> Result<Vec<serde_json::Value>, String> {
        let sql = "
            SELECT 'FACTURE' AS type, numero AS titre, etat AS statut, total_ttc AS montant, date_emission AS date, NULL AS details
            FROM factures WHERE client_id = ?1 AND deleted_at IS NULL
            UNION ALL
            SELECT 'DEVIS', numero, statut, total_ttc, date_emission, NULL FROM devis WHERE client_id = ?1 AND deleted_at IS NULL
            UNION ALL
            SELECT 'PAIEMENT', p.numero_recu, p.mode, p.montant, p.date, f.numero FROM paiements p INNER JOIN factures f ON f.id = p.facture_id WHERE f.client_id = ?1
            UNION ALL
            SELECT 'NOTE', 'Note commerciale', NULL, NULL, created_at, contenu FROM client_notes WHERE client_id = ?1
            UNION ALL
            SELECT 'RELANCE', sujet, statut, NULL, COALESCE(date_realisation, date_prevue, created_at), notes FROM crm_relances WHERE client_id = ?1
            UNION ALL
            SELECT 'ECHEANCE', titre, statut, NULL, COALESCE(date_echeance, created_at), notes FROM crm_echeances WHERE client_id = ?1
            UNION ALL
            SELECT 'OPPORTUNITE', titre, statut, montant_estime, created_at, etape FROM crm_opportunites WHERE client_id = ?1
            ORDER BY date DESC
            LIMIT 200
        ";
        let mut stmt = self.conn.prepare(sql).map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map(params![client_id], |row| {
                Ok(serde_json::json!({
                    "type": row.get::<_, String>(0)?,
                    "titre": row.get::<_, String>(1)?,
                    "statut": row.get::<_, Option<String>>(2)?,
                    "montant": row.get::<_, Option<f64>>(3)?,
                    "date": row.get::<_, Option<String>>(4)?,
                    "details": row.get::<_, Option<String>>(5)?,
                }))
            })
            .map_err(|error| error.to_string())?;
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

fn client_name(nom: Option<String>, prenom: Option<String>) -> String {
    [nom, prenom]
        .into_iter()
        .flatten()
        .collect::<Vec<_>>()
        .join(" ")
}

fn relance_json(row: &rusqlite::Row<'_>) -> rusqlite::Result<serde_json::Value> {
    Ok(serde_json::json!({
        "id": row.get::<_, i32>(0)?, "client_id": row.get::<_, i32>(1)?,
        "client_nom": client_name(row.get(2)?, row.get(3)?), "type": row.get::<_, String>(4)?,
        "sujet": row.get::<_, String>(5)?, "statut": row.get::<_, String>(6)?,
        "date_prevue": row.get::<_, Option<String>>(7)?, "date_realisation": row.get::<_, Option<String>>(8)?,
        "responsable": row.get::<_, Option<String>>(9)?, "notes": row.get::<_, Option<String>>(10)?,
        "created_at": row.get::<_, Option<String>>(11)?,
    }))
}

fn echeance_json(row: &rusqlite::Row<'_>) -> rusqlite::Result<serde_json::Value> {
    Ok(serde_json::json!({
        "id": row.get::<_, i32>(0)?, "client_id": row.get::<_, i32>(1)?,
        "client_nom": client_name(row.get(2)?, row.get(3)?), "titre": row.get::<_, String>(4)?,
        "type": row.get::<_, String>(5)?, "statut": row.get::<_, String>(6)?,
        "date_echeance": row.get::<_, Option<String>>(7)?, "notes": row.get::<_, Option<String>>(8)?,
        "created_at": row.get::<_, Option<String>>(9)?,
    }))
}

fn opportunite_json(row: &rusqlite::Row<'_>) -> rusqlite::Result<serde_json::Value> {
    Ok(serde_json::json!({
        "id": row.get::<_, i32>(0)?, "client_id": row.get::<_, i32>(1)?,
        "client_nom": client_name(row.get(2)?, row.get(3)?), "titre": row.get::<_, String>(4)?,
        "etape": row.get::<_, String>(5)?, "statut": row.get::<_, String>(6)?,
        "montant_estime": row.get::<_, f64>(7)?, "probabilite": row.get::<_, f64>(8)?,
        "date_cloture_prevue": row.get::<_, Option<String>>(9)?, "source": row.get::<_, Option<String>>(10)?,
        "notes": row.get::<_, Option<String>>(11)?, "created_at": row.get::<_, Option<String>>(12)?,
        "closed_at": row.get::<_, Option<String>>(13)?,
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
