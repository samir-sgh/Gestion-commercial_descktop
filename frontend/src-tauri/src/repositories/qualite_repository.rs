use rusqlite::{params, Connection};
use serde::Deserialize;

use crate::utils::{generate_uuid, now};

#[derive(Debug, Deserialize)]
pub struct NonConformiteRequest {
    pub produit_id: Option<i32>,
    pub r#type: String,
    pub gravite: String,
    pub description: String,
    pub decision: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateControleRequest {
    pub bon_reception_id: Option<i32>,
    pub resultat: String,
    pub controleur: Option<String>,
    pub date_controle: Option<String>,
    pub notes: Option<String>,
    pub non_conformites: Vec<NonConformiteRequest>,
}

#[derive(Debug, Deserialize)]
pub struct CreateActionRequest {
    pub non_conformite_id: i32,
    pub titre: String,
    pub responsable: Option<String>,
    pub date_echeance: Option<String>,
    pub description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CloseActionRequest {
    pub id: i32,
    pub resultat: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateDocumentRequest {
    pub controle_id: Option<i32>,
    pub non_conformite_id: Option<i32>,
    pub titre: String,
    pub type_document: Option<String>,
    pub chemin: Option<String>,
    pub notes: Option<String>,
}

pub struct QualiteRepository<'a> {
    conn: &'a Connection,
}

impl<'a> QualiteRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    pub fn list_controles(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT qc.id, qc.numero, qc.bon_reception_id, br.numero, qc.statut, qc.resultat,
                   qc.controleur, qc.date_controle, qc.notes, qc.created_at,
                   COUNT(qnc.id) AS nc_count
            FROM qualite_controles qc
            LEFT JOIN bons_reception br ON br.id = qc.bon_reception_id
            LEFT JOIN qualite_non_conformites qnc ON qnc.controle_id = qc.id
            GROUP BY qc.id
            ORDER BY qc.created_at DESC, qc.id DESC
            ",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i32>(0)?,
                    "numero": row.get::<_, String>(1)?,
                    "bon_reception_id": row.get::<_, Option<i32>>(2)?,
                    "bon_reception_numero": row.get::<_, Option<String>>(3)?,
                    "statut": row.get::<_, String>(4)?,
                    "resultat": row.get::<_, String>(5)?,
                    "controleur": row.get::<_, Option<String>>(6)?,
                    "date_controle": row.get::<_, Option<String>>(7)?,
                    "notes": row.get::<_, Option<String>>(8)?,
                    "created_at": row.get::<_, Option<String>>(9)?,
                    "non_conformites_count": row.get::<_, i64>(10)?,
                }))
            })
            .map_err(|error| error.to_string())?;
        collect(rows)
    }

    pub fn create_controle(&self, request: &CreateControleRequest) -> Result<i32, String> {
        let resultat = request.resultat.trim().to_uppercase();
        if !matches!(
            resultat.as_str(),
            "ACCEPTE" | "REFUSE" | "ACCEPTE_RESERVE" | "EN_ATTENTE"
        ) {
            return Err("Résultat contrôle invalide".to_string());
        }
        let transaction = self
            .conn
            .unchecked_transaction()
            .map_err(|error| error.to_string())?;
        let numero = self.next_number("CQ", "qualite_controles")?;
        let statut = if resultat == "EN_ATTENTE" {
            "BROUILLON"
        } else {
            "TERMINE"
        };
        transaction.execute(
            "INSERT INTO qualite_controles (uuid, numero, bon_reception_id, statut, resultat, controleur, date_controle, notes, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![generate_uuid(), numero, request.bon_reception_id.filter(|id| *id > 0), statut, resultat, clean(&request.controleur), clean(&request.date_controle), clean(&request.notes), now()],
        ).map_err(|error| error.to_string())?;
        let controle_id = transaction.last_insert_rowid() as i32;

        for nc in &request.non_conformites {
            if nc.description.trim().is_empty() {
                continue;
            }
            transaction.execute(
                "INSERT INTO qualite_non_conformites (uuid, controle_id, bon_reception_id, produit_id, type, gravite, statut, description, decision, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'OUVERTE', ?7, ?8, ?9)",
                params![generate_uuid(), controle_id, request.bon_reception_id.filter(|id| *id > 0), nc.produit_id.filter(|id| *id > 0), nc.r#type.trim().to_uppercase(), nc.gravite.trim().to_uppercase(), nc.description.trim(), clean(&nc.decision), now()],
            ).map_err(|error| error.to_string())?;
        }
        transaction.commit().map_err(|error| error.to_string())?;
        Ok(controle_id)
    }

    pub fn list_non_conformites(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT qnc.id, qnc.controle_id, qc.numero, qnc.bon_reception_id, br.numero,
                   qnc.produit_id, p.reference, p.nom, qnc.type, qnc.gravite, qnc.statut,
                   qnc.description, qnc.decision, qnc.created_at, qnc.closed_at,
                   COUNT(qac.id) AS actions_count
            FROM qualite_non_conformites qnc
            LEFT JOIN qualite_controles qc ON qc.id = qnc.controle_id
            LEFT JOIN bons_reception br ON br.id = qnc.bon_reception_id
            LEFT JOIN produits p ON p.id = qnc.produit_id
            LEFT JOIN qualite_actions_correctives qac ON qac.non_conformite_id = qnc.id
            GROUP BY qnc.id
            ORDER BY qnc.created_at DESC, qnc.id DESC
            ",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map([], nc_json)
            .map_err(|error| error.to_string())?;
        collect(rows)
    }

    pub fn list_actions(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT a.id, a.non_conformite_id, a.titre, a.responsable, a.statut, a.date_echeance,
                   a.date_realisation, a.description, a.resultat, a.created_at, nc.description
            FROM qualite_actions_correctives a
            INNER JOIN qualite_non_conformites nc ON nc.id = a.non_conformite_id
            ORDER BY COALESCE(a.date_echeance, a.created_at) DESC
            ",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i32>(0)?,
                    "non_conformite_id": row.get::<_, i32>(1)?,
                    "titre": row.get::<_, String>(2)?,
                    "responsable": row.get::<_, Option<String>>(3)?,
                    "statut": row.get::<_, String>(4)?,
                    "date_echeance": row.get::<_, Option<String>>(5)?,
                    "date_realisation": row.get::<_, Option<String>>(6)?,
                    "description": row.get::<_, Option<String>>(7)?,
                    "resultat": row.get::<_, Option<String>>(8)?,
                    "created_at": row.get::<_, Option<String>>(9)?,
                    "non_conformite_description": row.get::<_, String>(10)?,
                }))
            })
            .map_err(|error| error.to_string())?;
        collect(rows)
    }

    pub fn create_action(&self, request: &CreateActionRequest) -> Result<i32, String> {
        if request.non_conformite_id <= 0 || request.titre.trim().is_empty() {
            return Err("Non-conformité et titre obligatoires".to_string());
        }
        self.conn.execute(
            "INSERT INTO qualite_actions_correctives (uuid, non_conformite_id, titre, responsable, statut, date_echeance, description, created_at) VALUES (?1, ?2, ?3, ?4, 'A_FAIRE', ?5, ?6, ?7)",
            params![generate_uuid(), request.non_conformite_id, request.titre.trim(), clean(&request.responsable), clean(&request.date_echeance), clean(&request.description), now()],
        ).map_err(|error| error.to_string())?;
        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn close_action(&self, request: &CloseActionRequest) -> Result<(), String> {
        let updated = self.conn.execute(
            "UPDATE qualite_actions_correctives SET statut = 'TERMINEE', date_realisation = ?1, resultat = ?2 WHERE id = ?3",
            params![now(), clean(&request.resultat), request.id],
        ).map_err(|error| error.to_string())?;
        if updated == 0 {
            return Err("Action corrective introuvable".to_string());
        }
        Ok(())
    }

    pub fn list_documents(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self.conn.prepare(
            "SELECT d.id, d.controle_id, qc.numero, d.non_conformite_id, d.titre, d.type_document, d.chemin, d.notes, d.created_at FROM qualite_documents d LEFT JOIN qualite_controles qc ON qc.id = d.controle_id ORDER BY d.created_at DESC, d.id DESC",
        ).map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i32>(0)?,
                    "controle_id": row.get::<_, Option<i32>>(1)?,
                    "controle_numero": row.get::<_, Option<String>>(2)?,
                    "non_conformite_id": row.get::<_, Option<i32>>(3)?,
                    "titre": row.get::<_, String>(4)?,
                    "type_document": row.get::<_, Option<String>>(5)?,
                    "chemin": row.get::<_, Option<String>>(6)?,
                    "notes": row.get::<_, Option<String>>(7)?,
                    "created_at": row.get::<_, Option<String>>(8)?,
                }))
            })
            .map_err(|error| error.to_string())?;
        collect(rows)
    }

    pub fn create_document(&self, request: &CreateDocumentRequest) -> Result<i32, String> {
        if request.titre.trim().is_empty() {
            return Err("Titre document obligatoire".to_string());
        }
        self.conn.execute(
            "INSERT INTO qualite_documents (uuid, controle_id, non_conformite_id, titre, type_document, chemin, notes, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![generate_uuid(), request.controle_id.filter(|id| *id > 0), request.non_conformite_id.filter(|id| *id > 0), request.titre.trim(), clean(&request.type_document), clean(&request.chemin), clean(&request.notes), now()],
        ).map_err(|error| error.to_string())?;
        Ok(self.conn.last_insert_rowid() as i32)
    }

    fn next_number(&self, prefix: &str, table: &str) -> Result<String, String> {
        let sql = format!("SELECT COUNT(*) FROM {table}");
        let count: i64 = self
            .conn
            .query_row(&sql, [], |row| row.get(0))
            .map_err(|error| error.to_string())?;
        Ok(format!("{}-{:05}", prefix, count + 1))
    }
}

fn clean(value: &Option<String>) -> Option<String> {
    value
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string)
}

fn nc_json(row: &rusqlite::Row<'_>) -> rusqlite::Result<serde_json::Value> {
    Ok(serde_json::json!({
        "id": row.get::<_, i32>(0)?,
        "controle_id": row.get::<_, Option<i32>>(1)?,
        "controle_numero": row.get::<_, Option<String>>(2)?,
        "bon_reception_id": row.get::<_, Option<i32>>(3)?,
        "bon_reception_numero": row.get::<_, Option<String>>(4)?,
        "produit_id": row.get::<_, Option<i32>>(5)?,
        "produit_reference": row.get::<_, Option<String>>(6)?,
        "produit_nom": row.get::<_, Option<String>>(7)?,
        "type": row.get::<_, String>(8)?,
        "gravite": row.get::<_, String>(9)?,
        "statut": row.get::<_, String>(10)?,
        "description": row.get::<_, String>(11)?,
        "decision": row.get::<_, Option<String>>(12)?,
        "created_at": row.get::<_, Option<String>>(13)?,
        "closed_at": row.get::<_, Option<String>>(14)?,
        "actions_count": row.get::<_, i64>(15)?,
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
