use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::Deserialize;

use crate::utils::{generate_uuid, now};

#[derive(Debug, Deserialize)]
pub struct CreateEquipementRequest {
    pub code: String,
    pub nom: String,
    pub r#type: Option<String>,
    pub marque: Option<String>,
    pub modele: Option<String>,
    pub numero_serie: Option<String>,
    pub localisation: Option<String>,
    pub date_mise_service: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct InterventionPieceRequest {
    pub produit_id: i32,
    pub quantite: f64,
    pub cout_unitaire: Option<f64>,
}

#[derive(Debug, Deserialize)]
pub struct CreateInterventionRequest {
    pub equipement_id: i32,
    pub depot_id: Option<i32>,
    pub r#type: String,
    pub priorite: String,
    pub date_prevue: Option<String>,
    pub technicien: Option<String>,
    pub description: Option<String>,
    pub pieces: Vec<InterventionPieceRequest>,
}

#[derive(Debug, Deserialize)]
pub struct CloseInterventionRequest {
    pub id: i32,
    pub diagnostic: Option<String>,
    pub solution: Option<String>,
    pub cout_main_oeuvre: Option<f64>,
}

pub struct MaintenanceRepository<'a> {
    conn: &'a Connection,
}

impl<'a> MaintenanceRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    pub fn list_equipements(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT e.id, e.code, e.nom, e.type, e.marque, e.modele, e.numero_serie, e.localisation,
                   e.date_mise_service, e.statut, e.notes, e.created_at,
                   COUNT(i.id) AS interventions_count,
                   MAX(i.date_fin) AS derniere_intervention
            FROM maintenance_equipements e
            LEFT JOIN maintenance_interventions i ON i.equipement_id = e.id
            GROUP BY e.id
            ORDER BY e.created_at DESC, e.id DESC
            ",
            )
            .map_err(|error| error.to_string())?;

        let rows = stmt
            .query_map([], |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i32>(0)?,
                    "code": row.get::<_, String>(1)?,
                    "nom": row.get::<_, String>(2)?,
                    "type": row.get::<_, Option<String>>(3)?,
                    "marque": row.get::<_, Option<String>>(4)?,
                    "modele": row.get::<_, Option<String>>(5)?,
                    "numero_serie": row.get::<_, Option<String>>(6)?,
                    "localisation": row.get::<_, Option<String>>(7)?,
                    "date_mise_service": row.get::<_, Option<String>>(8)?,
                    "statut": row.get::<_, String>(9)?,
                    "notes": row.get::<_, Option<String>>(10)?,
                    "created_at": row.get::<_, Option<String>>(11)?,
                    "interventions_count": row.get::<_, i64>(12)?,
                    "derniere_intervention": row.get::<_, Option<String>>(13)?,
                }))
            })
            .map_err(|error| error.to_string())?;

        let mut data = Vec::new();
        for row in rows {
            data.push(row.map_err(|error| error.to_string())?);
        }
        Ok(data)
    }

    pub fn create_equipement(&self, request: &CreateEquipementRequest) -> Result<i32, String> {
        if request.code.trim().is_empty() || request.nom.trim().is_empty() {
            return Err("Code et nom équipement obligatoires".to_string());
        }

        self.conn
            .execute(
                "
            INSERT INTO maintenance_equipements (
                uuid, code, nom, type, marque, modele, numero_serie, localisation,
                date_mise_service, statut, notes, created_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'ACTIF', ?10, ?11)
            ",
                params![
                    generate_uuid(),
                    request.code.trim(),
                    request.nom.trim(),
                    clean(&request.r#type),
                    clean(&request.marque),
                    clean(&request.modele),
                    clean(&request.numero_serie),
                    clean(&request.localisation),
                    clean(&request.date_mise_service),
                    clean(&request.notes),
                    now()
                ],
            )
            .map_err(|error| error.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn list_interventions(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT i.id, i.numero, i.equipement_id, e.code, e.nom, i.depot_id, d.nom,
                   i.type, i.priorite, i.statut, i.date_prevue, i.date_debut, i.date_fin,
                   i.technicien, i.description, i.diagnostic, i.solution,
                   i.cout_pieces, i.cout_main_oeuvre, i.cout_total, i.created_at
            FROM maintenance_interventions i
            INNER JOIN maintenance_equipements e ON e.id = i.equipement_id
            LEFT JOIN depots d ON d.id = i.depot_id
            ORDER BY COALESCE(i.date_prevue, i.created_at) DESC, i.id DESC
            LIMIT 150
            ",
            )
            .map_err(|error| error.to_string())?;

        let rows = stmt
            .query_map([], |row| intervention_json(row))
            .map_err(|error| error.to_string())?;
        let mut data = Vec::new();
        for row in rows {
            data.push(row.map_err(|error| error.to_string())?);
        }
        Ok(data)
    }

    pub fn get_intervention(&self, id: i32) -> Result<serde_json::Value, String> {
        let intervention = self
            .conn
            .query_row(
                "
            SELECT i.id, i.numero, i.equipement_id, e.code, e.nom, i.depot_id, d.nom,
                   i.type, i.priorite, i.statut, i.date_prevue, i.date_debut, i.date_fin,
                   i.technicien, i.description, i.diagnostic, i.solution,
                   i.cout_pieces, i.cout_main_oeuvre, i.cout_total, i.created_at
            FROM maintenance_interventions i
            INNER JOIN maintenance_equipements e ON e.id = i.equipement_id
            LEFT JOIN depots d ON d.id = i.depot_id
            WHERE i.id = ?1
            ",
                params![id],
                intervention_json,
            )
            .optional()
            .map_err(|error| error.to_string())?
            .ok_or_else(|| "Intervention introuvable".to_string())?;

        Ok(serde_json::json!({
            "intervention": intervention,
            "pieces": self.intervention_pieces(id)?,
        }))
    }

    pub fn create_intervention(&self, request: &CreateInterventionRequest) -> Result<i32, String> {
        if request.equipement_id <= 0 {
            return Err("Équipement obligatoire".to_string());
        }

        let transaction = self
            .conn
            .unchecked_transaction()
            .map_err(|error| error.to_string())?;
        let exists: i64 = transaction
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM maintenance_equipements WHERE id = ?1)",
                params![request.equipement_id],
                |row| row.get(0),
            )
            .map_err(|error| error.to_string())?;
        if exists != 1 {
            return Err("Équipement introuvable".to_string());
        }

        let numero = self.next_intervention_number()?;
        transaction
            .execute(
                "
            INSERT INTO maintenance_interventions (
                uuid, numero, equipement_id, depot_id, type, priorite, statut, date_prevue,
                technicien, description, cout_pieces, cout_total, created_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'PLANIFIEE', ?7, ?8, ?9, 0, 0, ?10)
            ",
                params![
                    generate_uuid(),
                    numero,
                    request.equipement_id,
                    request.depot_id.filter(|id| *id > 0),
                    request.r#type.trim().to_uppercase(),
                    request.priorite.trim().to_uppercase(),
                    clean(&request.date_prevue),
                    clean(&request.technicien),
                    clean(&request.description),
                    now()
                ],
            )
            .map_err(|error| error.to_string())?;
        let intervention_id = transaction.last_insert_rowid() as i32;

        let mut cout_pieces = 0.0;
        for piece in &request.pieces {
            if piece.produit_id <= 0 || piece.quantite <= 0.0 {
                continue;
            }
            let cout_unitaire = match piece.cout_unitaire {
                Some(value) if value >= 0.0 => value,
                _ => Self::product_purchase_price(&transaction, piece.produit_id)?,
            };
            let cout_total = cout_unitaire * piece.quantite;
            cout_pieces += cout_total;
            transaction.execute(
                "
                INSERT INTO maintenance_intervention_pieces (uuid, intervention_id, produit_id, quantite, cout_unitaire, cout_total)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                ",
                params![generate_uuid(), intervention_id, piece.produit_id, piece.quantite, cout_unitaire, cout_total],
            ).map_err(|error| error.to_string())?;
        }

        transaction.execute(
            "UPDATE maintenance_interventions SET cout_pieces = ?1, cout_total = ?1 WHERE id = ?2",
            params![cout_pieces, intervention_id],
        ).map_err(|error| error.to_string())?;

        transaction.commit().map_err(|error| error.to_string())?;
        Ok(intervention_id)
    }

    pub fn close_intervention(&self, request: &CloseInterventionRequest) -> Result<(), String> {
        if request.id <= 0 {
            return Err("Intervention invalide".to_string());
        }

        let transaction = self
            .conn
            .unchecked_transaction()
            .map_err(|error| error.to_string())?;
        let (numero, depot_id, statut, cout_pieces): (String, Option<i32>, String, f64) = transaction.query_row(
            "SELECT numero, depot_id, statut, cout_pieces FROM maintenance_interventions WHERE id = ?1",
            params![request.id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
        ).optional().map_err(|error| error.to_string())?.ok_or_else(|| "Intervention introuvable".to_string())?;

        if statut == "TERMINEE" {
            return Err("Intervention déjà terminée".to_string());
        }

        let pieces = Self::pieces_tx(&transaction, request.id)?;
        if !pieces.is_empty() && depot_id.is_none() {
            return Err("Un dépôt est obligatoire pour consommer les pièces".to_string());
        }
        let depot_id = depot_id.unwrap_or(0);

        for piece in &pieces {
            let before = Self::current_stock(&transaction, piece.produit_id, depot_id)?;
            if before < piece.quantite {
                return Err(format!(
                    "Stock insuffisant pour {}. Disponible: {}, requis: {}",
                    piece.produit_nom, before, piece.quantite
                ));
            }
        }

        for piece in &pieces {
            let before = Self::current_stock(&transaction, piece.produit_id, depot_id)?;
            let after = before - piece.quantite;
            Self::upsert_stock(&transaction, piece.produit_id, depot_id, after)?;
            Self::insert_movement(
                &transaction,
                piece.produit_id,
                depot_id,
                piece.quantite,
                before,
                after,
                &numero,
            )?;
            Self::sync_product_quantity(&transaction, piece.produit_id)?;
        }

        let cout_main_oeuvre = request.cout_main_oeuvre.unwrap_or(0.0).max(0.0);
        transaction
            .execute(
                "
            UPDATE maintenance_interventions
            SET statut = 'TERMINEE', date_debut = COALESCE(date_debut, ?1), date_fin = ?1,
                diagnostic = ?2, solution = ?3, cout_main_oeuvre = ?4, cout_total = ?5
            WHERE id = ?6
            ",
                params![
                    now(),
                    clean(&request.diagnostic),
                    clean(&request.solution),
                    cout_main_oeuvre,
                    cout_pieces + cout_main_oeuvre,
                    request.id
                ],
            )
            .map_err(|error| error.to_string())?;

        transaction.commit().map_err(|error| error.to_string())?;
        Ok(())
    }

    pub fn history_by_equipment(
        &self,
        equipement_id: i32,
    ) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
            SELECT i.id, i.numero, i.equipement_id, e.code, e.nom, i.depot_id, d.nom,
                   i.type, i.priorite, i.statut, i.date_prevue, i.date_debut, i.date_fin,
                   i.technicien, i.description, i.diagnostic, i.solution,
                   i.cout_pieces, i.cout_main_oeuvre, i.cout_total, i.created_at
            FROM maintenance_interventions i
            INNER JOIN maintenance_equipements e ON e.id = i.equipement_id
            LEFT JOIN depots d ON d.id = i.depot_id
            WHERE i.equipement_id = ?1
            ORDER BY COALESCE(i.date_fin, i.date_prevue, i.created_at) DESC
            ",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map(params![equipement_id], intervention_json)
            .map_err(|error| error.to_string())?;
        let mut data = Vec::new();
        for row in rows {
            data.push(row.map_err(|error| error.to_string())?);
        }
        Ok(data)
    }

    fn intervention_pieces(&self, intervention_id: i32) -> Result<Vec<serde_json::Value>, String> {
        Ok(Self::pieces_tx(self.conn, intervention_id)?
            .into_iter()
            .map(|p| {
                serde_json::json!({
                    "id": p.id,
                    "produit_id": p.produit_id,
                    "produit_reference": p.produit_reference,
                    "produit_nom": p.produit_nom,
                    "quantite": p.quantite,
                    "cout_unitaire": p.cout_unitaire,
                    "cout_total": p.cout_total,
                })
            })
            .collect())
    }

    fn next_intervention_number(&self) -> Result<String, String> {
        let count: i64 = self
            .conn
            .query_row(
                "SELECT COUNT(*) FROM maintenance_interventions",
                [],
                |row| row.get(0),
            )
            .map_err(|error| error.to_string())?;
        Ok(format!("INT-{:05}", count + 1))
    }

    fn product_purchase_price(conn: &Connection, produit_id: i32) -> Result<f64, String> {
        conn.query_row(
            "SELECT prix_achat FROM produits WHERE id = ?1 AND deleted_at IS NULL",
            params![produit_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| error.to_string())?
        .ok_or_else(|| "Pièce produit introuvable".to_string())
    }

    fn current_stock(conn: &Connection, produit_id: i32, depot_id: i32) -> Result<f64, String> {
        conn.query_row(
            "SELECT quantite FROM stock_actuel WHERE produit_id = ?1 AND depot_id = ?2",
            params![produit_id, depot_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| error.to_string())
        .map(|value| value.unwrap_or(0.0))
    }

    fn upsert_stock(
        transaction: &Transaction<'_>,
        produit_id: i32,
        depot_id: i32,
        quantite: f64,
    ) -> Result<(), String> {
        transaction.execute(
            "INSERT INTO stock_actuel (uuid, produit_id, depot_id, quantite, updated_at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(produit_id, depot_id) DO UPDATE SET quantite = excluded.quantite, updated_at = excluded.updated_at",
            params![generate_uuid(), produit_id, depot_id, quantite, now()],
        ).map_err(|error| error.to_string())?;
        Ok(())
    }

    fn insert_movement(
        transaction: &Transaction<'_>,
        produit_id: i32,
        depot_id: i32,
        quantite: f64,
        before: f64,
        after: f64,
        reference: &str,
    ) -> Result<(), String> {
        transaction.execute(
            "INSERT INTO stock_mouvements (uuid, produit_id, depot_id, type, quantite, stock_avant, stock_apres, reference_document, created_at) VALUES (?1, ?2, ?3, 'SORTIE', ?4, ?5, ?6, ?7, ?8)",
            params![generate_uuid(), produit_id, depot_id, quantite, before, after, reference, now()],
        ).map_err(|error| error.to_string())?;
        Ok(())
    }

    fn sync_product_quantity(transaction: &Transaction<'_>, produit_id: i32) -> Result<(), String> {
        transaction.execute("UPDATE produits SET quantite = COALESCE((SELECT SUM(quantite) FROM stock_actuel WHERE produit_id = ?1), 0) WHERE id = ?1", params![produit_id]).map_err(|error| error.to_string())?;
        Ok(())
    }

    fn pieces_tx(conn: &Connection, intervention_id: i32) -> Result<Vec<PieceLine>, String> {
        let mut stmt = conn.prepare(
            "
            SELECT mp.id, mp.produit_id, p.reference, p.nom, mp.quantite, mp.cout_unitaire, mp.cout_total
            FROM maintenance_intervention_pieces mp
            INNER JOIN produits p ON p.id = mp.produit_id
            WHERE mp.intervention_id = ?1
            ORDER BY mp.id ASC
            ",
        ).map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map(params![intervention_id], |row| {
                Ok(PieceLine {
                    id: row.get(0)?,
                    produit_id: row.get(1)?,
                    produit_reference: row.get(2)?,
                    produit_nom: row.get(3)?,
                    quantite: row.get(4)?,
                    cout_unitaire: row.get(5)?,
                    cout_total: row.get(6)?,
                })
            })
            .map_err(|error| error.to_string())?;
        let mut lines = Vec::new();
        for row in rows {
            lines.push(row.map_err(|error| error.to_string())?);
        }
        Ok(lines)
    }
}

fn clean(value: &Option<String>) -> Option<String> {
    value
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(str::to_string)
}

fn intervention_json(row: &rusqlite::Row<'_>) -> rusqlite::Result<serde_json::Value> {
    Ok(serde_json::json!({
        "id": row.get::<_, i32>(0)?,
        "numero": row.get::<_, String>(1)?,
        "equipement_id": row.get::<_, i32>(2)?,
        "equipement_code": row.get::<_, String>(3)?,
        "equipement_nom": row.get::<_, String>(4)?,
        "depot_id": row.get::<_, Option<i32>>(5)?,
        "depot_nom": row.get::<_, Option<String>>(6)?,
        "type": row.get::<_, String>(7)?,
        "priorite": row.get::<_, String>(8)?,
        "statut": row.get::<_, String>(9)?,
        "date_prevue": row.get::<_, Option<String>>(10)?,
        "date_debut": row.get::<_, Option<String>>(11)?,
        "date_fin": row.get::<_, Option<String>>(12)?,
        "technicien": row.get::<_, Option<String>>(13)?,
        "description": row.get::<_, Option<String>>(14)?,
        "diagnostic": row.get::<_, Option<String>>(15)?,
        "solution": row.get::<_, Option<String>>(16)?,
        "cout_pieces": row.get::<_, f64>(17)?,
        "cout_main_oeuvre": row.get::<_, f64>(18)?,
        "cout_total": row.get::<_, f64>(19)?,
        "created_at": row.get::<_, Option<String>>(20)?,
    }))
}

struct PieceLine {
    id: i32,
    produit_id: i32,
    produit_reference: String,
    produit_nom: String,
    quantite: f64,
    cout_unitaire: f64,
    cout_total: f64,
}
