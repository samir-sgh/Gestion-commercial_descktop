#![allow(dead_code)]

use rusqlite::{params, Connection, OptionalExtension};

use crate::models::{Client, CreateDevisRequest, Devis, DevisFilter, LigneDevis};

use crate::utils::{generate_uuid, now};

use super::base_repository::Page;

pub struct DevisRepository<'a> {
    conn: &'a Connection,
}

impl<'a> DevisRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn map_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Devis> {
        Ok(Devis {
            id: row.get(0)?,
            uuid: row.get(1)?,
            numero: row.get(2)?,
            client_id: row.get(3)?,
            date_emission: row.get(4)?,
            date_validite: row.get(5)?,
            statut: row.get(6)?,
            remise_globale: row.get(7)?,
            total_ht: row.get(8)?,
            total_tva: row.get(9)?,
            total_ttc: row.get(10)?,
            notes_client: row.get(11)?,
            created_at: row.get(12)?,
            client: None,
            lignes: Vec::new(),
        })
    }

    fn map_ligne_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<LigneDevis> {
        Ok(LigneDevis {
            id: row.get(0)?,
            uuid: row.get(1)?,
            produit_id: row.get(2)?,
            description: row.get(3)?,
            quantite: row.get(4)?,
            prix_unitaire_ht: row.get(5)?,
            remise: row.get(6)?,
            total_ht: row.get(7)?,
        })
    }

    pub fn get_next_numero(conn: &Connection) -> Result<String, String> {
        let max_numero: Option<String> = conn
            .query_row("SELECT MAX(numero) FROM devis", [], |row| {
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

        Ok(format!("DEV-{:06}", next_num))
    }

    fn load_lignes(&self, devis_id: i32) -> Result<Vec<LigneDevis>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT id, uuid, produit_id, description, quantite, prix_unitaire_ht, remise, total_ht
                FROM devis_lignes
                WHERE devis_id = ?1
                ORDER BY id ASC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![devis_id], Self::map_ligne_row)
            .map_err(|e| e.to_string())?;

        let mut lignes = Vec::new();
        for row in rows {
            lignes.push(row.map_err(|e| e.to_string())?);
        }

        Ok(lignes)
    }

    fn get_client(&self, client_id: i32) -> Result<Option<Client>, String> {
        self.conn
            .query_row(
                "SELECT id, uuid, nom, prenom, email, telephone, adresse, ville, ice, type,
                        actif, created_at, code_postal, pays, if_fiscal, rc, notes, limite_credit
                 FROM clients WHERE id = ?1",
                params![client_id],
                |row| {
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
                        actif: row.get(10)?,
                        created_at: row.get(11)?,
                        code_postal: row.get(12)?,
                        pays: row.get(13)?,
                        if_fiscal: row.get(14)?,
                        rc: row.get(15)?,
                        notes: row.get(16)?,
                        limite_credit: row.get(17)?,
                    })
                },
            )
            .optional()
            .map_err(|e| e.to_string())
    }

    pub fn search(&self, filter: &DevisFilter) -> Result<Page<Devis>, String> {
        let search = filter.search.as_deref().unwrap_or("").trim().to_lowercase();
        let statut = filter.statut.as_deref().unwrap_or("").trim();

        let mut stmt = self
            .conn
            .prepare(
                "
                SELECT
                    d.id, d.uuid, d.numero, d.client_id,
                    d.date_emission, d.date_validite, d.statut,
                    d.remise_globale, d.total_ht, d.total_tva, d.total_ttc,
                    d.notes_client, d.created_at
                FROM devis d
                LEFT JOIN clients c ON c.id = d.client_id
                WHERE d.deleted_at IS NULL
                  AND (?1 = '' OR LOWER(d.numero) LIKE '%' || ?1 || '%' OR LOWER(COALESCE(c.nom, '')) LIKE '%' || ?1 || '%')
                  AND (?2 = '' OR d.statut = ?2)
                ORDER BY d.id DESC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![search, statut], Self::map_row)
            .map_err(|e| e.to_string())?;

        let mut all_devis = Vec::new();
        for row in rows {
            all_devis.push(row.map_err(|e| e.to_string())?);
        }

        let total = all_devis.len() as i32;
        let page = filter.page.unwrap_or(1).max(1);
        let page_size = filter.page_size.unwrap_or(20).max(1);

        let start = ((page - 1) * page_size) as usize;
        let end = (start + page_size as usize).min(all_devis.len());

        let data = if start >= all_devis.len() {
            Vec::new()
        } else {
            all_devis[start..end].to_vec()
        };

        let mut data = data;
        for devis in &mut data {
            devis.client = self.get_client(devis.client_id)?;
        }

        Ok(Page {
            data,
            total,
            page,
            page_size,
        })
    }

    pub fn find_by_id(&self, id: i32) -> Result<Option<Devis>, String> {
        let devis = self
            .conn
            .query_row(
                "
                SELECT
                    d.id, d.uuid, d.numero, d.client_id,
                    d.date_emission, d.date_validite, d.statut,
                    d.remise_globale, d.total_ht, d.total_tva, d.total_ttc,
                    d.notes_client, d.created_at
                FROM devis d
                WHERE d.id = ?1
                  AND d.deleted_at IS NULL
                LIMIT 1
                ",
                params![id],
                Self::map_row,
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let Some(mut devis) = devis else {
            return Ok(None);
        };

        devis.lignes = self.load_lignes(devis.id)?;
        devis.client = self.get_client(devis.client_id)?;

        Ok(Some(devis))
    }

    pub fn create(&self, data: &CreateDevisRequest) -> Result<i32, String> {
        let numero = Self::get_next_numero(self.conn)?;
        let uuid = generate_uuid();
        let timestamp = now();

        let mut total_ht_lignes: f64 = 0.0;
        for ligne in &data.lignes {
            let ligne_total =
                ligne.quantite * ligne.prix_unitaire_ht * (1.0 - ligne.remise / 100.0);
            total_ht_lignes += ligne_total;
        }

        let total_ht = total_ht_lignes * (1.0 - data.remise_globale / 100.0);
        let total_tva = total_ht * 0.20;
        let total_ttc = total_ht + total_tva;

        self.conn
            .execute_batch("BEGIN TRANSACTION")
            .map_err(|e| e.to_string())?;

        let result = (|| -> Result<i32, String> {
            self.conn
                .execute(
                    "
                    INSERT INTO devis (
                        uuid, numero, client_id, date_emission, date_validite,
                        statut, remise_globale, total_ht, total_tva, total_ttc,
                        notes_client, created_at
                    )
                    VALUES (?1, ?2, ?3, ?4, ?5, 'BROUILLON', ?6, ?7, ?8, ?9, ?10, ?11)
                    ",
                    params![
                        uuid,
                        numero,
                        data.client_id,
                        data.date_emission,
                        data.date_validite,
                        data.remise_globale,
                        total_ht,
                        total_tva,
                        total_ttc,
                        data.notes_client,
                        timestamp,
                    ],
                )
                .map_err(|e| e.to_string())?;

            let devis_id = self.conn.last_insert_rowid() as i32;

            for ligne in &data.lignes {
                let ligne_total =
                    ligne.quantite * ligne.prix_unitaire_ht * (1.0 - ligne.remise / 100.0);

                self.conn
                    .execute(
                        "
                        INSERT INTO devis_lignes (
                            uuid, devis_id, produit_id, description,
                            quantite, prix_unitaire_ht, remise, total_ht
                        )
                        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                        ",
                        params![
                            generate_uuid(),
                            devis_id,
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

            Ok(devis_id)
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
        let affected = self
            .conn
            .execute(
                "
                UPDATE devis
                SET statut = ?1
                WHERE id = ?2
                  AND deleted_at IS NULL
                ",
                params![statut, id],
            )
            .map_err(|e| e.to_string())?;

        if affected == 0 {
            return Err("Devis introuvable".to_string());
        }

        Ok(())
    }

    pub fn delete_lignes(&self, devis_id: i32) -> Result<(), String> {
        self.conn
            .execute(
                "DELETE FROM devis_lignes WHERE devis_id = ?1",
                params![devis_id],
            )
            .map_err(|e| e.to_string())?;

        Ok(())
    }
}
