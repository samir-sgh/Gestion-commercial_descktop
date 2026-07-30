#![allow(dead_code)]

use rusqlite::{params, Connection, OptionalExtension};

use crate::models::{
    BonReception, BonReceptionFilter, CreateBonReceptionRequest, Fournisseur, LigneBonReception,
};

use crate::utils::{generate_uuid, now};

use super::base_repository::Page;

pub struct BonReceptionRepository<'a> {
    conn: &'a Connection,
}

impl<'a> BonReceptionRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<BonReception> {
        let fournisseur = match row.get::<_, Option<i32>>(9)? {
            Some(id) => Some(Fournisseur {
                id,
                uuid: row.get(10)?,
                nom: row.get(11)?,
                email: row.get(12)?,
                telephone: row.get(13)?,
                adresse: row.get(14)?,
                ville: row.get(15)?,
                r#type: row.get(16)?,
                ice: row.get(17)?,
                rc: row.get(18)?,
                delai_livraison: row.get(19)?,
                actif: row.get::<_, Option<i32>>(20)?.unwrap_or(0) == 1,
                created_at: row.get(21)?,
            }),
            None => None,
        };

        Ok(BonReception {
            id: row.get(0)?,
            uuid: row.get(1)?,
            numero: row.get(2)?,
            bon_commande_id: row.get(3)?,
            fournisseur_id: row.get(4)?,
            date: row.get(5)?,
            statut: row.get(6)?,
            notes: row.get(7)?,
            created_at: row.get(8)?,
            fournisseur,
            bon_commande_origine: None,
            article_principal: row.get(22).ok(),
            lignes: Vec::new(),
        })
    }

    fn map_ligne_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<LigneBonReception> {
        Ok(LigneBonReception {
            id: row.get(0)?,
            uuid: row.get(1)?,
            bon_commande_ligne_id: row.get(2)?,
            produit_id: row.get(3)?,
            produit_nom: row.get(4)?,
            produit_reference: row.get(5)?,
            depot_id: row.get(6)?,
            description: row.get(7)?,
            quantite_attendue: row.get(8)?,
            quantite_recue: row.get(9)?,
        })
    }

    pub fn get_next_numero(conn: &Connection) -> Result<String, String> {
        let max_numero: Option<String> = conn
            .query_row("SELECT MAX(numero) FROM bons_reception", [], |row| {
                row.get::<_, Option<String>>(0)
            })
            .map_err(|e| e.to_string())?;

        let next_num = match max_numero {
            Some(numero) => {
                let parts: Vec<&str> = numero.split('-').collect();
                if parts.len() == 2 {
                    let num: i64 = parts[1].parse().unwrap_or(0);
                    num + 1
                } else {
                    1
                }
            }
            None => 1,
        };

        Ok(format!("BR-{:06}", next_num))
    }

    fn load_lignes(&self, bon_reception_id: i32) -> Result<Vec<LigneBonReception>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT bl.id, bl.uuid, bl.bon_commande_ligne_id, bl.produit_id,
                       p.nom, p.reference,
                       bl.depot_id, bl.description, bl.quantite_attendue, bl.quantite_recue
                FROM bons_reception_lignes bl
                LEFT JOIN produits p ON p.id = bl.produit_id
                WHERE bl.bon_reception_id = ?1
                ORDER BY bl.id ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![bon_reception_id], Self::map_ligne_row)
            .map_err(|e| e.to_string())?;

        let mut lignes = Vec::new();
        for row in rows {
            lignes.push(row.map_err(|e| e.to_string())?);
        }

        Ok(lignes)
    }

    pub fn search(&self, filter: &BonReceptionFilter) -> Result<Page<BonReception>, String> {
        let search = filter.search.as_deref().unwrap_or("").trim().to_lowercase();

        let mut where_clauses = vec!["br.deleted_at IS NULL".to_string()];
        let mut query_params: Vec<Box<dyn rusqlite::types::ToSql>> = vec![];

        if !search.is_empty() {
            where_clauses.push(
                "(LOWER(br.numero) LIKE ? OR LOWER(f.nom) LIKE ? OR EXISTS (
                    SELECT 1
                    FROM bons_reception_lignes brr
                    LEFT JOIN produits p ON p.id = brr.produit_id
                    WHERE brr.bon_reception_id = br.id
                      AND (
                        LOWER(COALESCE(p.nom, '')) LIKE ?
                        OR LOWER(COALESCE(p.reference, '')) LIKE ?
                        OR LOWER(COALESCE(brr.description, '')) LIKE ?
                      )
                ))"
                .replace('\n', " ")
                .replace("  ", " "),
            );
            let pattern = format!("%{}%", search);
            query_params.push(Box::new(pattern.clone()));
            query_params.push(Box::new(pattern.clone()));
            query_params.push(Box::new(pattern.clone()));
            query_params.push(Box::new(pattern.clone()));
            query_params.push(Box::new(pattern));
        }

        if let Some(fournisseur_id) = filter.fournisseur_id {
            where_clauses.push("br.fournisseur_id = ?".to_string());
            query_params.push(Box::new(fournisseur_id));
        }

        let where_sql = where_clauses.join(" AND ");

        let page = filter.page.unwrap_or(1).max(1);
        let page_size = filter.page_size.unwrap_or(20).max(1);
        let offset = (page - 1) * page_size;

        let count_sql = format!(
            "SELECT COUNT(*) FROM bons_reception br LEFT JOIN fournisseurs f ON br.fournisseur_id = f.id WHERE {}",
            where_sql
        );
        let param_refs: Vec<&dyn rusqlite::types::ToSql> =
            query_params.iter().map(|p| p.as_ref()).collect();
        let total: i32 = self
            .conn
            .query_row(&count_sql, param_refs.as_slice(), |row| row.get(0))
            .map_err(|e| e.to_string())?;

        let data_sql = format!(
            "SELECT br.id, br.uuid, br.numero, br.bon_commande_id, br.fournisseur_id,
                    br.date, br.statut, br.notes, br.created_at,
                    f.id, f.uuid, f.nom, f.email, f.telephone, f.adresse,
                    f.ville, f.type, f.ice, f.rc, f.delai_livraison, f.actif, f.created_at,
                    (
                        SELECT COALESCE(p.nom, brr.description, '')
                        FROM bons_reception_lignes brr
                        LEFT JOIN produits p ON p.id = brr.produit_id
                        WHERE brr.bon_reception_id = br.id
                        ORDER BY brr.id ASC
                        LIMIT 1
                    ) AS article_principal
              FROM bons_reception br
              LEFT JOIN fournisseurs f ON br.fournisseur_id = f.id
              WHERE {}
             ORDER BY br.id DESC
             LIMIT ? OFFSET ?",
            where_sql
        );

        let mut stmt = self.conn.prepare(&data_sql).map_err(|e| e.to_string())?;
        let mut all_params: Vec<Box<dyn rusqlite::types::ToSql>> = query_params;
        all_params.push(Box::new(page_size));
        all_params.push(Box::new(offset));
        let all_param_refs: Vec<&dyn rusqlite::types::ToSql> =
            all_params.iter().map(|p| p.as_ref()).collect();

        let rows = stmt
            .query_map(all_param_refs.as_slice(), Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut data = Vec::new();
        for row in rows {
            data.push(row.map_err(|e| e.to_string())?);
        }

        Ok(Page {
            data,
            total,
            page,
            page_size,
        })
    }

    pub fn find_by_id(&self, id: i32) -> Result<Option<BonReception>, String> {
        let br = self
            .conn
            .query_row(
                "
                SELECT br.id, br.uuid, br.numero, br.bon_commande_id, br.fournisseur_id,
                       br.date, br.statut, br.notes, br.created_at,
                       f.id, f.uuid, f.nom, f.email, f.telephone, f.adresse,
                        f.ville, f.type, f.ice, f.rc, f.delai_livraison, f.actif, f.created_at,
                       (
                           SELECT COALESCE(p.nom, brr.description, '')
                           FROM bons_reception_lignes brr
                           LEFT JOIN produits p ON p.id = brr.produit_id
                           WHERE brr.bon_reception_id = br.id
                           ORDER BY brr.id ASC
                           LIMIT 1
                       ) AS article_principal
                 FROM bons_reception br
                 LEFT JOIN fournisseurs f ON br.fournisseur_id = f.id
                 WHERE br.id = ?1 AND br.deleted_at IS NULL
                ",
                params![id],
                Self::map_row,
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let Some(mut br) = br else {
            return Ok(None);
        };

        br.lignes = self.load_lignes(br.id)?;
        br.bon_commande_origine = self.get_bon_commande_summary(br.bon_commande_id)?;

        Ok(Some(br))
    }

    fn get_bon_commande_summary(
        &self,
        bon_commande_id: Option<i32>,
    ) -> Result<Option<serde_json::Value>, String> {
        let Some(id) = bon_commande_id else {
            return Ok(None);
        };

        let summary = self
            .conn
            .query_row(
                "SELECT id, numero FROM bons_commande WHERE id = ?1 AND deleted_at IS NULL",
                params![id],
                |row| {
                    Ok(serde_json::json!({
                        "id": row.get::<_, i32>(0)?,
                        "numero": row.get::<_, String>(1)?,
                    }))
                },
            )
            .optional()
            .map_err(|e| e.to_string())?;

        Ok(summary)
    }

    pub fn update_statut(&self, id: i32, statut: &str) -> Result<(), String> {
        let affected = self
            .conn
            .execute(
                "UPDATE bons_reception SET statut = ?1 WHERE id = ?2 AND deleted_at IS NULL",
                params![statut, id],
            )
            .map_err(|e| e.to_string())?;

        if affected == 0 {
            return Err("Bon de réception introuvable".to_string());
        }

        Ok(())
    }

    pub fn create(&self, data: &CreateBonReceptionRequest) -> Result<i32, String> {
        let numero = Self::get_next_numero(self.conn)?;
        let uuid = generate_uuid();
        let timestamp = now();

        self.conn
            .execute_batch("BEGIN TRANSACTION")
            .map_err(|e| e.to_string())?;

        let result = (|| -> Result<i32, String> {
            if let Some(bon_commande_id) = data.bon_commande_id {
                let statut: String = self
                    .conn
                    .query_row(
                        "SELECT statut FROM bons_commande WHERE id = ?1 AND deleted_at IS NULL",
                        params![bon_commande_id],
                        |row| row.get(0),
                    )
                    .optional()
                    .map_err(|e| e.to_string())?
                    .ok_or_else(|| "Bon de commande introuvable".to_string())?;

                if !matches!(statut.as_str(), "ENVOYE" | "PARTIELLEMENT_RECU") {
                    return Err("La commande doit être envoyée avant réception".to_string());
                }
            }

            self.conn
                .execute(
                    "
                    INSERT INTO bons_reception (
                        uuid, numero, bon_commande_id, fournisseur_id,
                        date, statut, notes, created_at
                    )
                    VALUES (?1, ?2, ?3, ?4, ?5, 'EN_ATTENTE', ?6, ?7)
                    ",
                    params![
                        uuid,
                        numero,
                        data.bon_commande_id,
                        data.fournisseur_id,
                        data.date,
                        data.notes,
                        timestamp,
                    ],
                )
                .map_err(|e| e.to_string())?;

            let br_id = self.conn.last_insert_rowid() as i32;

            for ligne in &data.lignes {
                if ligne.quantite_recue <= 0.0 {
                    continue;
                }

                if let (Some(bc_id), Some(bc_ligne_id)) =
                    (data.bon_commande_id, ligne.bon_commande_ligne_id)
                {
                    let (ordered, already_received): (f64, f64) = self
                        .conn
                        .query_row(
                            "
                            SELECT bcl.quantite,
                                   COALESCE((
                                        SELECT SUM(brl.quantite_recue)
                                        FROM bons_reception_lignes brl
                                        INNER JOIN bons_reception br ON br.id = brl.bon_reception_id
                                        WHERE brl.bon_commande_ligne_id = bcl.id
                                          AND br.deleted_at IS NULL
                                   ), 0)
                            FROM bons_commande_lignes bcl
                            WHERE bcl.id = ?1 AND bcl.bon_commande_id = ?2
                            ",
                            params![bc_ligne_id, bc_id],
                            |row| Ok((row.get::<_, f64>(0)?, row.get::<_, f64>(1)?)),
                        )
                        .optional()
                        .map_err(|e| e.to_string())?
                        .ok_or_else(|| "Ligne de commande introuvable".to_string())?;

                    let remaining = (ordered - already_received).max(0.0);
                    if ligne.quantite_recue > remaining + 0.000001 {
                        return Err(format!(
                            "Réception supérieure au reliquat. Reste à recevoir : {}",
                            remaining
                        ));
                    }
                }

                self.conn
                    .execute(
                        "
                        INSERT INTO bons_reception_lignes (
                            uuid, bon_reception_id, bon_commande_ligne_id, produit_id, depot_id, description,
                            quantite_attendue, quantite_recue
                        )
                        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                        ",
                        params![
                            generate_uuid(),
                            br_id,
                            ligne.bon_commande_ligne_id,
                            ligne.produit_id,
                            ligne.depot_id,
                            ligne.description,
                            ligne.quantite_attendue,
                            ligne.quantite_recue,
                        ],
                    )
                    .map_err(|e| e.to_string())?;

                if let (Some(produit_id), Some(depot_id)) = (ligne.produit_id, ligne.depot_id) {
                    let stock_before: f64 = self
                        .conn
                        .query_row(
                            "SELECT quantite FROM stock_actuel WHERE produit_id = ?1 AND depot_id = ?2",
                            params![produit_id, depot_id],
                            |row| row.get(0),
                        )
                        .optional()
                        .map_err(|e| e.to_string())?
                        .unwrap_or(0.0);
                    let stock_after = stock_before + ligne.quantite_recue;

                    self.conn
                        .execute(
                            "
                            INSERT INTO stock_actuel (uuid, produit_id, depot_id, quantite, updated_at)
                            VALUES (?1, ?2, ?3, ?4, ?5)
                            ON CONFLICT(produit_id, depot_id)
                            DO UPDATE SET quantite = excluded.quantite, updated_at = excluded.updated_at
                            ",
                            params![generate_uuid(), produit_id, depot_id, stock_after, timestamp],
                        )
                        .map_err(|e| e.to_string())?;

                    self.conn
                        .execute(
                            "
                            INSERT INTO stock_mouvements (
                                uuid, produit_id, depot_id, type, quantite, stock_avant, stock_apres,
                                reference_document, created_at
                            )
                            VALUES (?1, ?2, ?3, 'ENTREE', ?4, ?5, ?6, ?7, ?8)
                            ",
                            params![
                                generate_uuid(),
                                produit_id,
                                depot_id,
                                ligne.quantite_recue,
                                stock_before,
                                stock_after,
                                numero,
                                timestamp,
                            ],
                        )
                        .map_err(|e| e.to_string())?;

                    self.conn
                        .execute(
                            "
                            UPDATE produits
                            SET quantite = COALESCE((SELECT SUM(sa.quantite) FROM stock_actuel sa WHERE sa.produit_id = ?1), 0)
                            WHERE id = ?1
                            ",
                            params![produit_id],
                        )
                        .map_err(|e| e.to_string())?;
                }
            }

            if let Some(bon_commande_id) = data.bon_commande_id {
                let (total_ordered, total_received): (f64, f64) = self
                    .conn
                    .query_row(
                        "
                        SELECT
                            COALESCE(SUM(bcl.quantite), 0),
                            COALESCE((
                                SELECT SUM(brl.quantite_recue)
                                FROM bons_reception_lignes brl
                                INNER JOIN bons_reception br ON br.id = brl.bon_reception_id
                                WHERE br.bon_commande_id = ?1
                                  AND br.deleted_at IS NULL
                            ), 0)
                        FROM bons_commande_lignes bcl
                        WHERE bcl.bon_commande_id = ?1
                        ",
                        params![bon_commande_id],
                        |row| Ok((row.get::<_, f64>(0)?, row.get::<_, f64>(1)?)),
                    )
                    .map_err(|e| e.to_string())?;

                let next_status = if total_received >= total_ordered && total_ordered > 0.0 {
                    "RECU"
                } else if total_received > 0.0 {
                    "PARTIELLEMENT_RECU"
                } else {
                    "ENVOYE"
                };

                self.conn
                    .execute(
                        "UPDATE bons_commande SET statut = ?1 WHERE id = ?2",
                        params![next_status, bon_commande_id],
                    )
                    .map_err(|e| e.to_string())?;
            }

            Ok(br_id)
        })();

        match result {
            Ok(id) => {
                self.conn
                    .execute_batch("COMMIT")
                    .map_err(|e| e.to_string())?;
                Ok(id)
            }
            Err(e) => {
                self.conn
                    .execute_batch("ROLLBACK")
                    .map_err(|e| e.to_string())?;
                Err(e)
            }
        }
    }
}
