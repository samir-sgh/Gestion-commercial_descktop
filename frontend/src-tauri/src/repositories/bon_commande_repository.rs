#![allow(dead_code)]

use rusqlite::{params, Connection, OptionalExtension};

use crate::models::{
    BonCommande, BonCommandeFilter, CreateBonCommandeRequest, Fournisseur, LigneBonCommande,
};

use crate::utils::{generate_uuid, now};

use super::base_repository::Page;

pub struct BonCommandeRepository<'a> {
    conn: &'a Connection,
}

impl<'a> BonCommandeRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<BonCommande> {
        let fournisseur = match row.get::<_, Option<i32>>(12)? {
            Some(id) => Some(Fournisseur {
                id,
                uuid: row.get(13)?,
                nom: row.get(14)?,
                email: row.get(15)?,
                telephone: row.get(16)?,
                adresse: row.get(17)?,
                ville: row.get(18)?,
                r#type: row.get(19)?,
                ice: row.get(20)?,
                rc: row.get(21)?,
                delai_livraison: row.get(22)?,
                actif: row.get::<_, Option<i32>>(23)?.unwrap_or(0) == 1,
                created_at: row.get(24)?,
            }),
            None => None,
        };

        Ok(BonCommande {
            id: row.get(0)?,
            uuid: row.get(1)?,
            numero: row.get(2)?,
            fournisseur_id: row.get(3)?,
            date_emission: row.get(4)?,
            date_livraison_prevue: row.get(5)?,
            statut: row.get(6)?,
            total_ht: row.get(7)?,
            total_tva: row.get(8)?,
            total_ttc: row.get(9)?,
            notes: row.get(10)?,
            created_at: row.get(11)?,
            fournisseur,
            article_principal: row.get(25)?,
            lignes: Vec::new(),
        })
    }

    fn map_ligne_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<LigneBonCommande> {
        let quantite = row.get::<_, f64>(4)?;
        let quantite_recue = row.get::<_, f64>(10)?;
        Ok(LigneBonCommande {
            id: row.get(0)?,
            uuid: row.get(1)?,
            produit_id: row.get(2)?,
            produit_nom: row.get(8)?,
            produit_reference: row.get(9)?,
            description: row.get(3)?,
            quantite,
            quantite_recue,
            quantite_restante: (quantite - quantite_recue).max(0.0),
            prix_unitaire_ht: row.get(5)?,
            remise: row.get(6)?,
            total_ht: row.get(7)?,
        })
    }

    pub fn get_next_numero(conn: &Connection) -> Result<String, String> {
        let max_numero: Option<String> = conn
            .query_row("SELECT MAX(numero) FROM bons_commande", [], |row| {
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

        Ok(format!("BC-{:06}", next_num))
    }

    fn load_lignes(&self, bon_commande_id: i32) -> Result<Vec<LigneBonCommande>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT bl.id, bl.uuid, bl.produit_id, bl.description, bl.quantite, bl.prix_unitaire_ht, bl.remise, bl.total_ht,
                       p.nom, p.reference,
                       COALESCE((
                            SELECT SUM(brl.quantite_recue)
                            FROM bons_reception_lignes brl
                            INNER JOIN bons_reception br ON br.id = brl.bon_reception_id
                            WHERE brl.bon_commande_ligne_id = bl.id
                              AND br.deleted_at IS NULL
                       ), 0) AS quantite_recue
                FROM bons_commande_lignes bl
                LEFT JOIN produits p ON p.id = bl.produit_id
                WHERE bl.bon_commande_id = ?1
                ORDER BY bl.id ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![bon_commande_id], Self::map_ligne_row)
            .map_err(|e| e.to_string())?;

        let mut lignes = Vec::new();
        for row in rows {
            lignes.push(row.map_err(|e| e.to_string())?);
        }

        Ok(lignes)
    }

    pub fn search(&self, filter: &BonCommandeFilter) -> Result<Page<BonCommande>, String> {
        let search = filter.search.as_deref().unwrap_or("").trim().to_lowercase();
        let statut = filter.statut.as_deref().unwrap_or("").trim();

        let mut where_clauses = vec!["bc.deleted_at IS NULL".to_string()];
        let mut query_params: Vec<Box<dyn rusqlite::types::ToSql>> = vec![];

        if !search.is_empty() {
            where_clauses.push(
                "(LOWER(bc.numero) LIKE ? OR LOWER(f.nom) LIKE ? OR EXISTS (
                    SELECT 1
                    FROM bons_commande_lignes bl
                    LEFT JOIN produits p ON p.id = bl.produit_id
                    WHERE bl.bon_commande_id = bc.id
                      AND (
                        LOWER(COALESCE(p.nom, '')) LIKE ?
                        OR LOWER(COALESCE(p.reference, '')) LIKE ?
                        OR LOWER(COALESCE(bl.description, '')) LIKE ?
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

        if !statut.is_empty() {
            where_clauses.push("bc.statut = ?".to_string());
            query_params.push(Box::new(statut.to_string()));
        }

        let where_sql = where_clauses.join(" AND ");

        let page = filter.page.unwrap_or(1).max(1);
        let page_size = filter.page_size.unwrap_or(20).max(1);
        let offset = (page - 1) * page_size;

        let count_sql = format!(
            "SELECT COUNT(*) FROM bons_commande bc LEFT JOIN fournisseurs f ON bc.fournisseur_id = f.id WHERE {}",
            where_sql
        );
        let param_refs: Vec<&dyn rusqlite::types::ToSql> =
            query_params.iter().map(|p| p.as_ref()).collect();
        let total: i32 = self
            .conn
            .query_row(&count_sql, param_refs.as_slice(), |row| row.get(0))
            .map_err(|e| e.to_string())?;

        let data_sql = format!(
            "SELECT bc.id, bc.uuid, bc.numero, bc.fournisseur_id,
                    bc.date_emission, bc.date_livraison_prevue, bc.statut,
                    bc.total_ht, bc.total_tva, bc.total_ttc,
                    bc.notes, bc.created_at,
                    f.id, f.uuid, f.nom, f.email, f.telephone, f.adresse,
                    f.ville, f.type, f.ice, f.rc, f.delai_livraison, f.actif, f.created_at,
                        (
                            SELECT COALESCE(
                                p.nom,
                                bl.description,
                                ''
                            )
                            FROM bons_commande_lignes bl
                            LEFT JOIN produits p ON p.id = bl.produit_id
                            WHERE bl.bon_commande_id = bc.id
                            ORDER BY bl.id ASC
                            LIMIT 1
                        ) AS article_principal
              FROM bons_commande bc
              LEFT JOIN fournisseurs f ON bc.fournisseur_id = f.id
              WHERE {}
             ORDER BY bc.id DESC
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

    pub fn find_by_id(&self, id: i32) -> Result<Option<BonCommande>, String> {
        let bc = self
            .conn
            .query_row(
                "
                SELECT bc.id, bc.uuid, bc.numero, bc.fournisseur_id,
                       bc.date_emission, bc.date_livraison_prevue, bc.statut,
                       bc.total_ht, bc.total_tva, bc.total_ttc,
                       bc.notes, bc.created_at,
                       f.id, f.uuid, f.nom, f.email, f.telephone, f.adresse,
                        f.ville, f.type, f.ice, f.rc, f.delai_livraison, f.actif, f.created_at,
                    (
                        SELECT COALESCE(
                            p.nom,
                            bl.description,
                            ''
                        )
                        FROM bons_commande_lignes bl
                        LEFT JOIN produits p ON p.id = bl.produit_id
                        WHERE bl.bon_commande_id = bc.id
                        ORDER BY bl.id ASC
                        LIMIT 1
                    ) AS article_principal
                 FROM bons_commande bc
                 LEFT JOIN fournisseurs f ON bc.fournisseur_id = f.id
                 WHERE bc.id = ?1 AND bc.deleted_at IS NULL
                ",
                params![id],
                Self::map_row,
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let Some(mut bc) = bc else {
            return Ok(None);
        };

        bc.lignes = self.load_lignes(bc.id)?;

        Ok(Some(bc))
    }

    pub fn create(&self, data: &CreateBonCommandeRequest) -> Result<i32, String> {
        let numero = Self::get_next_numero(self.conn)?;
        let uuid = generate_uuid();
        let timestamp = now();

        let mut total_ht_lignes: f64 = 0.0;
        for ligne in &data.lignes {
            let ligne_total =
                ligne.quantite * ligne.prix_unitaire_ht * (1.0 - ligne.remise / 100.0);
            total_ht_lignes += ligne_total;
        }

        let total_ht = total_ht_lignes;
        let total_tva = total_ht * 0.20;
        let total_ttc = total_ht + total_tva;

        self.conn
            .execute_batch("BEGIN TRANSACTION")
            .map_err(|e| e.to_string())?;

        let result = (|| -> Result<i32, String> {
            self.conn
                .execute(
                    "
                    INSERT INTO bons_commande (
                        uuid, numero, fournisseur_id, date_emission, date_livraison_prevue,
                        statut, total_ht, total_tva, total_ttc, notes, created_at
                    )
                    VALUES (?1, ?2, ?3, ?4, ?5, 'BROUILLON', ?6, ?7, ?8, ?9, ?10)
                    ",
                    params![
                        uuid,
                        numero,
                        data.fournisseur_id,
                        data.date_emission,
                        data.date_livraison_prevue,
                        total_ht,
                        total_tva,
                        total_ttc,
                        data.notes,
                        timestamp,
                    ],
                )
                .map_err(|e| e.to_string())?;

            let bc_id = self.conn.last_insert_rowid() as i32;

            for ligne in &data.lignes {
                let ligne_total =
                    ligne.quantite * ligne.prix_unitaire_ht * (1.0 - ligne.remise / 100.0);

                self.conn
                    .execute(
                        "
                        INSERT INTO bons_commande_lignes (
                            uuid, bon_commande_id, produit_id, description,
                            quantite, prix_unitaire_ht, remise, total_ht
                        )
                        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                        ",
                        params![
                            generate_uuid(),
                            bc_id,
                            ligne.produit_id,
                            ligne.description,
                            ligne.quantite,
                            ligne.prix_unitaire_ht,
                            ligne.remise,
                            ligne_total,
                        ],
                    )
                    .map_err(|e| e.to_string())?;
            }

            Ok(bc_id)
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

    pub fn update_statut(&self, id: i32, statut: &str) -> Result<(), String> {
        let next_status = statut.trim().to_uppercase();
        let current_status: String = self
            .conn
            .query_row(
                "
                SELECT statut
                FROM bons_commande
                WHERE id = ?1 AND deleted_at IS NULL
                ",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "Bon de commande introuvable".to_string())?;

        let allowed = matches!(
            (current_status.as_str(), next_status.as_str()),
            ("BROUILLON", "A_VALIDER")
                | ("BROUILLON", "ANNULE")
                | ("A_VALIDER", "VALIDE")
                | ("A_VALIDER", "BROUILLON")
                | ("A_VALIDER", "ANNULE")
                | ("VALIDE", "ENVOYE")
                | ("VALIDE", "ANNULE")
                | ("ENVOYE", "PARTIELLEMENT_RECU")
                | ("ENVOYE", "RECU")
                | ("ENVOYE", "ANNULE")
                | ("PARTIELLEMENT_RECU", "RECU")
        ) || current_status == next_status;

        if !allowed {
            return Err(format!(
                "Transition statut invalide : {} -> {}",
                current_status, next_status
            ));
        }

        let affected = self
            .conn
            .execute(
                "
                UPDATE bons_commande
                SET statut = ?1
                WHERE id = ?2 AND deleted_at IS NULL
                ",
                params![next_status, id],
            )
            .map_err(|e| e.to_string())?;

        if affected == 0 {
            return Err("Bon de commande introuvable".to_string());
        }

        Ok(())
    }
}
