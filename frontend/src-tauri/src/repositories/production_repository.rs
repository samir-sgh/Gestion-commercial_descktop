use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::Deserialize;

use crate::utils::{generate_uuid, now};

#[derive(Debug, Deserialize)]
pub struct BomLineRequest {
    pub composant_id: i32,
    pub quantite: f64,
    pub cout_unitaire: Option<f64>,
}

#[derive(Debug, Deserialize)]
pub struct SaveBomRequest {
    pub produit_fini_id: i32,
    pub nom: String,
    pub quantite_base: f64,
    pub lignes: Vec<BomLineRequest>,
}

#[derive(Debug, Deserialize)]
pub struct CreateOrdreFabricationRequest {
    pub bom_id: i32,
    pub depot_id: i32,
    pub quantite: f64,
    pub date_prevue: Option<String>,
    pub notes: Option<String>,
}

pub struct ProductionRepository<'a> {
    conn: &'a Connection,
}

impl<'a> ProductionRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    pub fn list_boms(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    b.id, b.produit_fini_id, b.nom, b.quantite_base, b.actif, b.created_at,
                    p.nom, p.reference,
                    COALESCE(SUM(bl.quantite * bl.cout_unitaire), 0) AS cout_unitaire
                FROM production_boms b
                INNER JOIN produits p ON p.id = b.produit_fini_id
                LEFT JOIN production_bom_lignes bl ON bl.bom_id = b.id
                GROUP BY b.id
                ORDER BY b.created_at DESC, b.id DESC
                ",
            )
            .map_err(|error| error.to_string())?;

        let rows = stmt
            .query_map([], |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i32>(0)?,
                    "produit_fini_id": row.get::<_, i32>(1)?,
                    "nom": row.get::<_, String>(2)?,
                    "quantite_base": row.get::<_, f64>(3)?,
                    "actif": row.get::<_, i64>(4)? == 1,
                    "created_at": row.get::<_, Option<String>>(5)?,
                    "produit_nom": row.get::<_, String>(6)?,
                    "produit_reference": row.get::<_, String>(7)?,
                    "cout_unitaire": row.get::<_, f64>(8)?,
                }))
            })
            .map_err(|error| error.to_string())?;

        let mut data = Vec::new();
        for row in rows {
            data.push(row.map_err(|error| error.to_string())?);
        }
        Ok(data)
    }

    pub fn get_bom(&self, id: i32) -> Result<serde_json::Value, String> {
        let bom = self
            .conn
            .query_row(
                "
                SELECT b.id, b.produit_fini_id, b.nom, b.quantite_base, b.actif, b.created_at, p.nom, p.reference
                FROM production_boms b
                INNER JOIN produits p ON p.id = b.produit_fini_id
                WHERE b.id = ?1
                ",
                params![id],
                |row| {
                    Ok(serde_json::json!({
                        "id": row.get::<_, i32>(0)?,
                        "produit_fini_id": row.get::<_, i32>(1)?,
                        "nom": row.get::<_, String>(2)?,
                        "quantite_base": row.get::<_, f64>(3)?,
                        "actif": row.get::<_, i64>(4)? == 1,
                        "created_at": row.get::<_, Option<String>>(5)?,
                        "produit_nom": row.get::<_, String>(6)?,
                        "produit_reference": row.get::<_, String>(7)?,
                    }))
                },
            )
            .optional()
            .map_err(|error| error.to_string())?
            .ok_or_else(|| "Nomenclature introuvable".to_string())?;

        let lignes = self.bom_lines(id)?;
        Ok(serde_json::json!({
            "bom": bom,
            "lignes": lignes,
        }))
    }

    pub fn save_bom(&self, request: &SaveBomRequest) -> Result<i32, String> {
        if request.produit_fini_id <= 0 {
            return Err("Produit fini obligatoire".to_string());
        }
        if request.nom.trim().is_empty() {
            return Err("Nom de nomenclature obligatoire".to_string());
        }
        if request.quantite_base <= 0.0 {
            return Err("La quantité de base doit être supérieure à zéro".to_string());
        }
        if request.lignes.is_empty() {
            return Err("Ajoutez au moins un composant".to_string());
        }

        let transaction = self
            .conn
            .unchecked_transaction()
            .map_err(|error| error.to_string())?;
        let existing_id = transaction
            .query_row(
                "SELECT id FROM production_boms WHERE produit_fini_id = ?1",
                params![request.produit_fini_id],
                |row| row.get::<_, i32>(0),
            )
            .optional()
            .map_err(|error| error.to_string())?;

        let bom_id = if let Some(id) = existing_id {
            transaction
                .execute(
                    "UPDATE production_boms SET nom = ?1, quantite_base = ?2, actif = 1, updated_at = ?3 WHERE id = ?4",
                    params![request.nom.trim(), request.quantite_base, now(), id],
                )
                .map_err(|error| error.to_string())?;
            transaction
                .execute(
                    "DELETE FROM production_bom_lignes WHERE bom_id = ?1",
                    params![id],
                )
                .map_err(|error| error.to_string())?;
            id
        } else {
            transaction
                .execute(
                    "
                    INSERT INTO production_boms (uuid, produit_fini_id, nom, quantite_base, actif, created_at)
                    VALUES (?1, ?2, ?3, ?4, 1, ?5)
                    ",
                    params![generate_uuid(), request.produit_fini_id, request.nom.trim(), request.quantite_base, now()],
                )
                .map_err(|error| error.to_string())?;
            transaction.last_insert_rowid() as i32
        };

        for line in &request.lignes {
            if line.composant_id <= 0 || line.composant_id == request.produit_fini_id {
                return Err("Composant invalide".to_string());
            }
            if line.quantite <= 0.0 {
                return Err("La quantité composant doit être supérieure à zéro".to_string());
            }

            let cout_unitaire = match line.cout_unitaire {
                Some(value) if value >= 0.0 => value,
                _ => Self::product_purchase_price(&transaction, line.composant_id)?,
            };

            transaction
                .execute(
                    "
                    INSERT INTO production_bom_lignes (uuid, bom_id, composant_id, quantite, cout_unitaire)
                    VALUES (?1, ?2, ?3, ?4, ?5)
                    ",
                    params![generate_uuid(), bom_id, line.composant_id, line.quantite, cout_unitaire],
                )
                .map_err(|error| error.to_string())?;
        }

        transaction.commit().map_err(|error| error.to_string())?;
        Ok(bom_id)
    }

    pub fn list_ordres(&self) -> Result<Vec<serde_json::Value>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT o.id, o.numero, o.bom_id, o.produit_fini_id, p.nom, p.reference, d.nom,
                       o.quantite, o.statut, o.cout_matiere, o.cout_production, o.date_prevue,
                       o.date_validation, o.created_at
                FROM ordres_fabrication o
                INNER JOIN produits p ON p.id = o.produit_fini_id
                INNER JOIN depots d ON d.id = o.depot_id
                ORDER BY o.created_at DESC, o.id DESC
                LIMIT 100
                ",
            )
            .map_err(|error| error.to_string())?;

        let rows = stmt
            .query_map([], |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i32>(0)?,
                    "numero": row.get::<_, String>(1)?,
                    "bom_id": row.get::<_, i32>(2)?,
                    "produit_fini_id": row.get::<_, i32>(3)?,
                    "produit_nom": row.get::<_, String>(4)?,
                    "produit_reference": row.get::<_, String>(5)?,
                    "depot_nom": row.get::<_, String>(6)?,
                    "quantite": row.get::<_, f64>(7)?,
                    "statut": row.get::<_, String>(8)?,
                    "cout_matiere": row.get::<_, f64>(9)?,
                    "cout_production": row.get::<_, f64>(10)?,
                    "date_prevue": row.get::<_, Option<String>>(11)?,
                    "date_validation": row.get::<_, Option<String>>(12)?,
                    "created_at": row.get::<_, Option<String>>(13)?,
                }))
            })
            .map_err(|error| error.to_string())?;

        let mut data = Vec::new();
        for row in rows {
            data.push(row.map_err(|error| error.to_string())?);
        }
        Ok(data)
    }

    pub fn create_ordre(&self, request: &CreateOrdreFabricationRequest) -> Result<i32, String> {
        if request.bom_id <= 0 || request.depot_id <= 0 || request.quantite <= 0.0 {
            return Err("BOM, dépôt et quantité sont obligatoires".to_string());
        }

        let transaction = self
            .conn
            .unchecked_transaction()
            .map_err(|error| error.to_string())?;
        let (produit_fini_id, quantite_base): (i32, f64) = transaction
            .query_row(
                "SELECT produit_fini_id, quantite_base FROM production_boms WHERE id = ?1 AND actif = 1",
                params![request.bom_id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .optional()
            .map_err(|error| error.to_string())?
            .ok_or_else(|| "Nomenclature introuvable ou inactive".to_string())?;

        let ratio = request.quantite / quantite_base;
        let lines = Self::bom_lines_tx(&transaction, request.bom_id)?;
        if lines.is_empty() {
            return Err("Cette nomenclature ne contient aucun composant".to_string());
        }

        let cout_matiere: f64 = lines
            .iter()
            .map(|line| line.quantite * ratio * line.cout_unitaire)
            .sum();
        let numero = self.next_of_number()?;

        transaction
            .execute(
                "
                INSERT INTO ordres_fabrication (
                    uuid, numero, bom_id, produit_fini_id, depot_id, quantite, statut,
                    cout_matiere, cout_production, date_prevue, notes, created_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'BROUILLON', ?7, ?8, ?9, ?10, ?11)
                ",
                params![
                    generate_uuid(),
                    numero,
                    request.bom_id,
                    produit_fini_id,
                    request.depot_id,
                    request.quantite,
                    cout_matiere,
                    cout_matiere,
                    request.date_prevue,
                    request.notes,
                    now()
                ],
            )
            .map_err(|error| error.to_string())?;
        let ordre_id = transaction.last_insert_rowid() as i32;

        for line in lines {
            let qty = line.quantite * ratio;
            let cout_total = qty * line.cout_unitaire;
            transaction
                .execute(
                    "
                    INSERT INTO ordre_fabrication_lignes (
                        uuid, ordre_id, composant_id, quantite_prevue, quantite_consommee, cout_unitaire, cout_total
                    )
                    VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6)
                    ",
                    params![generate_uuid(), ordre_id, line.composant_id, qty, line.cout_unitaire, cout_total],
                )
                .map_err(|error| error.to_string())?;
        }

        transaction.commit().map_err(|error| error.to_string())?;
        Ok(ordre_id)
    }

    pub fn get_ordre(&self, id: i32) -> Result<serde_json::Value, String> {
        let ordre = self
            .conn
            .query_row(
                "
                SELECT o.id, o.numero, o.bom_id, o.produit_fini_id, o.depot_id, p.nom, p.reference, d.nom,
                       o.quantite, o.statut, o.cout_matiere, o.cout_production, o.date_prevue,
                       o.date_validation, o.notes, o.created_at
                FROM ordres_fabrication o
                INNER JOIN produits p ON p.id = o.produit_fini_id
                INNER JOIN depots d ON d.id = o.depot_id
                WHERE o.id = ?1
                ",
                params![id],
                |row| {
                    Ok(serde_json::json!({
                        "id": row.get::<_, i32>(0)?,
                        "numero": row.get::<_, String>(1)?,
                        "bom_id": row.get::<_, i32>(2)?,
                        "produit_fini_id": row.get::<_, i32>(3)?,
                        "depot_id": row.get::<_, i32>(4)?,
                        "produit_nom": row.get::<_, String>(5)?,
                        "produit_reference": row.get::<_, String>(6)?,
                        "depot_nom": row.get::<_, String>(7)?,
                        "quantite": row.get::<_, f64>(8)?,
                        "statut": row.get::<_, String>(9)?,
                        "cout_matiere": row.get::<_, f64>(10)?,
                        "cout_production": row.get::<_, f64>(11)?,
                        "date_prevue": row.get::<_, Option<String>>(12)?,
                        "date_validation": row.get::<_, Option<String>>(13)?,
                        "notes": row.get::<_, Option<String>>(14)?,
                        "created_at": row.get::<_, Option<String>>(15)?,
                    }))
                },
            )
            .optional()
            .map_err(|error| error.to_string())?
            .ok_or_else(|| "Ordre de fabrication introuvable".to_string())?;

        let lignes = self.ordre_lines(id)?;
        Ok(serde_json::json!({ "ordre": ordre, "lignes": lignes }))
    }

    pub fn validate_ordre(&self, id: i32) -> Result<(), String> {
        let transaction = self
            .conn
            .unchecked_transaction()
            .map_err(|error| error.to_string())?;
        let (numero, produit_fini_id, depot_id, quantite, statut): (String, i32, i32, f64, String) = transaction
            .query_row(
                "SELECT numero, produit_fini_id, depot_id, quantite, statut FROM ordres_fabrication WHERE id = ?1",
                params![id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?)),
            )
            .optional()
            .map_err(|error| error.to_string())?
            .ok_or_else(|| "Ordre de fabrication introuvable".to_string())?;

        if statut != "BROUILLON" {
            return Err("Seuls les ordres brouillon peuvent être validés".to_string());
        }

        let lignes = Self::ordre_lines_tx(&transaction, id)?;
        for line in &lignes {
            let stock = Self::current_stock(&transaction, line.composant_id, depot_id)?;
            if stock < line.quantite_prevue {
                return Err(format!(
                    "Stock insuffisant pour {}. Disponible: {}, requis: {}",
                    line.composant_nom, stock, line.quantite_prevue
                ));
            }
        }

        for line in &lignes {
            let before = Self::current_stock(&transaction, line.composant_id, depot_id)?;
            let after = before - line.quantite_prevue;
            Self::upsert_stock(&transaction, line.composant_id, depot_id, after)?;
            Self::insert_movement(
                &transaction,
                line.composant_id,
                depot_id,
                "SORTIE",
                line.quantite_prevue,
                before,
                after,
                &numero,
            )?;
            Self::sync_product_quantity(&transaction, line.composant_id)?;
            transaction
                .execute(
                    "UPDATE ordre_fabrication_lignes SET quantite_consommee = quantite_prevue WHERE id = ?1",
                    params![line.id],
                )
                .map_err(|error| error.to_string())?;
        }

        let before = Self::current_stock(&transaction, produit_fini_id, depot_id)?;
        let after = before + quantite;
        Self::upsert_stock(&transaction, produit_fini_id, depot_id, after)?;
        Self::insert_movement(
            &transaction,
            produit_fini_id,
            depot_id,
            "ENTREE",
            quantite,
            before,
            after,
            &numero,
        )?;
        Self::sync_product_quantity(&transaction, produit_fini_id)?;

        transaction
            .execute(
                "UPDATE ordres_fabrication SET statut = 'TERMINE', date_validation = ?1 WHERE id = ?2",
                params![now(), id],
            )
            .map_err(|error| error.to_string())?;

        transaction.commit().map_err(|error| error.to_string())?;
        Ok(())
    }

    fn bom_lines(&self, bom_id: i32) -> Result<Vec<serde_json::Value>, String> {
        let lines = Self::bom_lines_tx(self.conn, bom_id)?;
        Ok(lines
            .into_iter()
            .map(|line| {
                serde_json::json!({
                    "id": line.id,
                    "composant_id": line.composant_id,
                    "composant_nom": line.composant_nom,
                    "composant_reference": line.composant_reference,
                    "quantite": line.quantite,
                    "cout_unitaire": line.cout_unitaire,
                    "cout_total": line.quantite * line.cout_unitaire,
                })
            })
            .collect())
    }

    fn ordre_lines(&self, ordre_id: i32) -> Result<Vec<serde_json::Value>, String> {
        let lines = Self::ordre_lines_tx(self.conn, ordre_id)?;
        Ok(lines
            .into_iter()
            .map(|line| {
                serde_json::json!({
                    "id": line.id,
                    "composant_id": line.composant_id,
                    "composant_nom": line.composant_nom,
                    "composant_reference": line.composant_reference,
                    "quantite_prevue": line.quantite_prevue,
                    "quantite_consommee": line.quantite_consommee,
                    "cout_unitaire": line.cout_unitaire,
                    "cout_total": line.cout_total,
                })
            })
            .collect())
    }

    fn next_of_number(&self) -> Result<String, String> {
        let count: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM ordres_fabrication", [], |row| {
                row.get(0)
            })
            .map_err(|error| error.to_string())?;
        Ok(format!("OF-{:05}", count + 1))
    }

    fn product_purchase_price(conn: &Connection, produit_id: i32) -> Result<f64, String> {
        conn.query_row(
            "SELECT prix_achat FROM produits WHERE id = ?1 AND deleted_at IS NULL",
            params![produit_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| error.to_string())?
        .ok_or_else(|| "Produit composant introuvable".to_string())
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
            "
            INSERT INTO stock_actuel (uuid, produit_id, depot_id, quantite, updated_at)
            VALUES (?1, ?2, ?3, ?4, ?5)
            ON CONFLICT(produit_id, depot_id) DO UPDATE SET quantite = excluded.quantite, updated_at = excluded.updated_at
            ",
            params![generate_uuid(), produit_id, depot_id, quantite, now()],
        ).map_err(|error| error.to_string())?;
        Ok(())
    }

    fn insert_movement(
        transaction: &Transaction<'_>,
        produit_id: i32,
        depot_id: i32,
        movement_type: &str,
        quantite: f64,
        before: f64,
        after: f64,
        reference: &str,
    ) -> Result<(), String> {
        transaction.execute(
            "
            INSERT INTO stock_mouvements (uuid, produit_id, depot_id, type, quantite, stock_avant, stock_apres, reference_document, created_at)
            VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
            ",
            params![generate_uuid(), produit_id, depot_id, movement_type, quantite, before, after, reference, now()],
        ).map_err(|error| error.to_string())?;
        Ok(())
    }

    fn sync_product_quantity(transaction: &Transaction<'_>, produit_id: i32) -> Result<(), String> {
        transaction.execute(
            "UPDATE produits SET quantite = COALESCE((SELECT SUM(quantite) FROM stock_actuel WHERE produit_id = ?1), 0) WHERE id = ?1",
            params![produit_id],
        ).map_err(|error| error.to_string())?;
        Ok(())
    }

    fn bom_lines_tx(conn: &Connection, bom_id: i32) -> Result<Vec<BomLine>, String> {
        let mut stmt = conn
            .prepare(
                "
            SELECT bl.id, bl.composant_id, p.nom, p.reference, bl.quantite, bl.cout_unitaire
            FROM production_bom_lignes bl
            INNER JOIN produits p ON p.id = bl.composant_id
            WHERE bl.bom_id = ?1
            ORDER BY bl.id ASC
            ",
            )
            .map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map(params![bom_id], |row| {
                Ok(BomLine {
                    id: row.get(0)?,
                    composant_id: row.get(1)?,
                    composant_nom: row.get(2)?,
                    composant_reference: row.get(3)?,
                    quantite: row.get(4)?,
                    cout_unitaire: row.get(5)?,
                })
            })
            .map_err(|error| error.to_string())?;

        let mut lines = Vec::new();
        for row in rows {
            lines.push(row.map_err(|error| error.to_string())?);
        }
        Ok(lines)
    }

    fn ordre_lines_tx(conn: &Connection, ordre_id: i32) -> Result<Vec<OrdreLine>, String> {
        let mut stmt = conn.prepare(
            "
            SELECT l.id, l.composant_id, p.nom, p.reference, l.quantite_prevue, l.quantite_consommee, l.cout_unitaire, l.cout_total
            FROM ordre_fabrication_lignes l
            INNER JOIN produits p ON p.id = l.composant_id
            WHERE l.ordre_id = ?1
            ORDER BY l.id ASC
            ",
        ).map_err(|error| error.to_string())?;
        let rows = stmt
            .query_map(params![ordre_id], |row| {
                Ok(OrdreLine {
                    id: row.get(0)?,
                    composant_id: row.get(1)?,
                    composant_nom: row.get(2)?,
                    composant_reference: row.get(3)?,
                    quantite_prevue: row.get(4)?,
                    quantite_consommee: row.get(5)?,
                    cout_unitaire: row.get(6)?,
                    cout_total: row.get(7)?,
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

struct BomLine {
    id: i32,
    composant_id: i32,
    composant_nom: String,
    composant_reference: String,
    quantite: f64,
    cout_unitaire: f64,
}

struct OrdreLine {
    id: i32,
    composant_id: i32,
    composant_nom: String,
    composant_reference: String,
    quantite_prevue: f64,
    quantite_consommee: f64,
    cout_unitaire: f64,
    cout_total: f64,
}
