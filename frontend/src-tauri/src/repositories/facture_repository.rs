#![allow(dead_code)]

use super::base_repository::Page;
use crate::models::{CreateFactureRequest, Facture, FactureFilter, LigneFacture, Paiement};
use crate::utils::{generate_uuid, now};
use rusqlite::{params, Connection, OptionalExtension};

pub struct FactureRepository<'a> {
    conn: &'a Connection,
}

impl<'a> FactureRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    pub fn search(&self, filter: &FactureFilter) -> Result<Page<Facture>, String> {
        let mut where_clauses = vec!["f.deleted_at IS NULL".to_string()];
        let mut query_params: Vec<Box<dyn rusqlite::types::ToSql>> = vec![];

        if let Some(ref statut) = filter.statut {
            where_clauses.push("f.etat = ?".to_string());
            query_params.push(Box::new(statut.clone()));
        }

        if let Some(true) = filter.impayee {
            where_clauses.push("f.solde_restant > 0".to_string());
        }

        if let Some(ref search) = filter.search {
            where_clauses.push("(f.numero LIKE ? OR f.notes_client LIKE ?)".to_string());
            let pattern = format!("%{}%", search);
            query_params.push(Box::new(pattern.clone()));
            query_params.push(Box::new(pattern));
        }

        let where_sql = where_clauses.join(" AND ");

        let page = filter.page.unwrap_or(1).max(1);
        let page_size = filter.page_size.unwrap_or(20).max(1);
        let offset = (page - 1) * page_size;

        let count_sql = format!("SELECT COUNT(*) FROM factures f WHERE {}", where_sql);
        let param_refs: Vec<&dyn rusqlite::types::ToSql> =
            query_params.iter().map(|p| p.as_ref()).collect();
        let total: i32 = self
            .conn
            .query_row(&count_sql, param_refs.as_slice(), |row| row.get(0))
            .map_err(|e| e.to_string())?;

        let data_sql = format!(
            "SELECT f.id, f.uuid, f.numero, f.devis_id, f.client_id, f.type, f.date_emission,
                    f.date_echeance, f.etat, f.remise_globale, f.total_ht, f.total_tva, f.total_ttc,
                    f.montant_paye, f.solde_restant, f.notes_client, f.created_at
             FROM factures f
             WHERE {}
             ORDER BY f.id DESC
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
            .query_map(all_param_refs.as_slice(), |row| {
                Ok(Facture {
                    id: row.get(0)?,
                    uuid: row.get(1)?,
                    numero: row.get(2)?,
                    devis_id: row.get(3)?,
                    client_id: row.get(4)?,
                    r#type: row.get(5)?,
                    date_emission: row.get(6)?,
                    date_echeance: row.get(7)?,
                    statut: row.get(8)?,
                    remise_globale: row.get(9)?,
                    total_ht: row.get(10)?,
                    total_tva: row.get(11)?,
                    total_ttc: row.get(12)?,
                    montant_paye: row.get(13)?,
                    solde_restant: row.get(14)?,
                    notes_client: row.get(15)?,
                    created_at: row.get(16)?,
                    lignes: vec![],
                    paiements: vec![],
                    client: None,
                    devis_source: None,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut data = Vec::new();
        for row in rows {
            data.push(row.map_err(|e| e.to_string())?);
        }

        for facture in &mut data {
            facture.client = self.get_client(facture.client_id)?;
        }

        Ok(Page {
            data,
            total,
            page,
            page_size,
        })
    }

    pub fn find_by_id(&self, id: i32) -> Result<Option<Facture>, String> {
        let facture = self
            .conn
            .query_row(
                "SELECT f.id, f.uuid, f.numero, f.devis_id, f.client_id, f.type, f.date_emission,
                        f.date_echeance, f.etat, f.remise_globale, f.total_ht, f.total_tva, f.total_ttc,
                        f.montant_paye, f.solde_restant, f.notes_client, f.created_at
                 FROM factures f
                 WHERE f.id = ? AND f.deleted_at IS NULL",
                params![id],
                |row| {
                    Ok(Facture {
                        id: row.get(0)?,
                        uuid: row.get(1)?,
                        numero: row.get(2)?,
                        devis_id: row.get(3)?,
                        client_id: row.get(4)?,
                        r#type: row.get(5)?,
                        date_emission: row.get(6)?,
                        date_echeance: row.get(7)?,
                        statut: row.get(8)?,
                        remise_globale: row.get(9)?,
                        total_ht: row.get(10)?,
                        total_tva: row.get(11)?,
                        total_ttc: row.get(12)?,
                        montant_paye: row.get(13)?,
                        solde_restant: row.get(14)?,
                        notes_client: row.get(15)?,
                        created_at: row.get(16)?,
                        lignes: vec![],
                        paiements: vec![],
                        client: None,
                        devis_source: None,
                    })
                },
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let mut facture = match facture {
            Some(f) => f,
            None => return Ok(None),
        };

        facture.lignes = self.get_lignes(id)?;
        facture.paiements = self.get_paiements(id)?;
        facture.client = self.get_client(facture.client_id)?;

        if let Some(devis_id) = facture.devis_id {
            facture.devis_source = self.get_devis_summary(devis_id);
        }

        Ok(Some(facture))
    }

    fn get_lignes(&self, facture_id: i32) -> Result<Vec<LigneFacture>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "SELECT id, uuid, produit_id, description, quantite, prix_unitaire_ht, remise, COALESCE(tva, 20), total_ht
                 FROM facture_lignes WHERE facture_id = ? ORDER BY id",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![facture_id], |row| {
                Ok(LigneFacture {
                    id: row.get(0)?,
                    uuid: row.get(1)?,
                    produit_id: row.get(2)?,
                    description: row.get(3)?,
                    quantite: row.get(4)?,
                    prix_unitaire_ht: row.get(5)?,
                    remise: row.get(6)?,
                    tva: row.get(7)?,
                    total_ht: row.get(8)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut lignes = Vec::new();
        for row in rows {
            lignes.push(row.map_err(|e| e.to_string())?);
        }
        Ok(lignes)
    }

    fn get_paiements(&self, facture_id: i32) -> Result<Vec<Paiement>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "SELECT id, uuid, numero_recu, facture_id, montant, mode, reference, date, notes
                 FROM paiements WHERE facture_id = ? ORDER BY id",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![facture_id], |row| {
                Ok(Paiement {
                    id: row.get(0)?,
                    uuid: row.get(1)?,
                    numero_recu: row.get(2)?,
                    facture_id: row.get(3)?,
                    montant: row.get(4)?,
                    mode: row.get(5)?,
                    reference: row.get(6)?,
                    date: row.get(7)?,
                    notes: row.get(8)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut paiements = Vec::new();
        for row in rows {
            paiements.push(row.map_err(|e| e.to_string())?);
        }
        Ok(paiements)
    }

    fn get_client(&self, client_id: i32) -> Result<Option<crate::models::Client>, String> {
        self.conn
            .query_row(
                "SELECT id, uuid, nom, prenom, email, telephone, adresse, ville, ice, type,
                        actif, created_at, code_postal, pays, if_fiscal, rc, notes, limite_credit
                 FROM clients WHERE id = ?",
                params![client_id],
                |row| {
                    Ok(crate::models::Client {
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
                        limite_credit: row.get(17)?,
                    })
                },
            )
            .optional()
            .map_err(|e| e.to_string())
    }

    fn get_devis_summary(&self, devis_id: i32) -> Option<serde_json::Value> {
        self.conn
            .query_row(
                "SELECT id, uuid, numero, client_id, date_emission, date_validite, statut,
                        remise_globale, total_ht, total_tva, total_ttc, notes_client, created_at
                 FROM devis WHERE id = ?",
                params![devis_id],
                |row| {
                    Ok(serde_json::json!({
                        "id": row.get::<_, i32>(0)?,
                        "uuid": row.get::<_, String>(1)?,
                        "numero": row.get::<_, String>(2)?,
                        "client_id": row.get::<_, i32>(3)?,
                        "date_emission": row.get::<_, Option<String>>(4)?,
                        "date_validite": row.get::<_, Option<String>>(5)?,
                        "statut": row.get::<_, String>(6)?,
                        "remise_globale": row.get::<_, f64>(7)?,
                        "total_ht": row.get::<_, f64>(8)?,
                        "total_tva": row.get::<_, f64>(9)?,
                        "total_ttc": row.get::<_, f64>(10)?,
                        "notes_client": row.get::<_, Option<String>>(11)?,
                        "created_at": row.get::<_, Option<String>>(12)?,
                    }))
                },
            )
            .optional()
            .ok()
            .flatten()
    }

    pub fn create(&self, data: &CreateFactureRequest) -> Result<i32, String> {
        self.conn
            .execute_batch("BEGIN TRANSACTION")
            .map_err(|e| e.to_string())?;

        let result = (|| -> Result<i32, String> {
            let numero = Self::get_next_numero_static(self.conn)?;

            let mut subtotal_ht = 0.0;
            let mut subtotal_tva = 0.0;
            for ligne in &data.lignes {
                let tva = ligne.tva.unwrap_or(20.0).max(0.0);
                let prix_unitaire_ht = ligne
                    .prix_unitaire_ttc
                    .map(|prix_ttc| prix_ttc / (1.0 + tva / 100.0))
                    .unwrap_or(ligne.prix_unitaire_ht);
                let ligne_total = ligne.quantite * prix_unitaire_ht * (1.0 - ligne.remise / 100.0);
                subtotal_ht += ligne_total;
                subtotal_tva += ligne_total * (tva / 100.0);
            }

            let global_discount_factor = 1.0 - data.remise_globale / 100.0;
            let total_ht = subtotal_ht * global_discount_factor;
            let total_tva = subtotal_tva * global_discount_factor;
            let total_ttc = total_ht + total_tva;

            let uuid = generate_uuid();
            let created = now();

            self.conn.execute(
                "INSERT INTO factures (uuid, numero, client_id, type, etat, date_emission, date_echeance,
                                      remise_globale, total_ht, total_tva, total_ttc, montant_paye, solde_restant,
                                      notes_client, created_at)
                 VALUES (?, ?, ?, ?, 'BROUILLON', ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)",
                params![
                    uuid,
                    numero,
                    data.client_id,
                    data.r#type,
                    data.date_emission,
                    data.date_echeance,
                    data.remise_globale,
                    total_ht,
                    total_tva,
                    total_ttc,
                    total_ttc,
                    data.notes_client,
                    created,
                ],
            )
            .map_err(|e| e.to_string())?;

            let facture_id = self.conn.last_insert_rowid() as i32;

            for ligne in &data.lignes {
                let ligne_uuid = generate_uuid();
                let tva = ligne.tva.unwrap_or(20.0).max(0.0);
                let prix_unitaire_ht = ligne
                    .prix_unitaire_ttc
                    .map(|prix_ttc| prix_ttc / (1.0 + tva / 100.0))
                    .unwrap_or(ligne.prix_unitaire_ht);
                let ligne_total = ligne.quantite * prix_unitaire_ht * (1.0 - ligne.remise / 100.0);

                self.conn.execute(
                    "INSERT INTO facture_lignes (uuid, facture_id, produit_id, description, quantite,
                                                 prix_unitaire_ht, remise, tva, total_ht)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    params![
                        ligne_uuid,
                        facture_id,
                        ligne.produit_id,
                        ligne.description,
                        ligne.quantite,
                        prix_unitaire_ht,
                        ligne.remise,
                        tva,
                        ligne_total,
                    ],
                )
                .map_err(|e| e.to_string())?;
            }

            Ok(facture_id)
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
        self.conn
            .execute(
                "UPDATE factures SET etat = ? WHERE id = ? AND deleted_at IS NULL",
                params![statut, id],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn add_paiement(
        &self,
        facture_id: i32,
        montant: f64,
        mode: &str,
        reference: Option<&str>,
        notes: Option<&str>,
        caisse_session_id: Option<i32>,
    ) -> Result<i32, String> {
        self.conn
            .execute_batch("BEGIN TRANSACTION")
            .map_err(|e| e.to_string())?;

        let result = (|| -> Result<i32, String> {
            let numero_recu = Self::get_next_recu_static(self.conn)?;

            let uuid = generate_uuid();
            let date = now();

            self.conn.execute(
                "INSERT INTO paiements (uuid, numero_recu, facture_id, caisse_session_id, montant, mode, reference, date, notes)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                params![uuid, numero_recu, facture_id, caisse_session_id, montant, mode, reference, date, notes],
            )
            .map_err(|e| e.to_string())?;

            let paiement_id = self.conn.last_insert_rowid() as i32;

            self.conn.execute(
                "UPDATE factures SET montant_paye = montant_paye + ?, solde_restant = solde_restant - ?
                 WHERE id = ?",
                params![montant, montant, facture_id],
            )
            .map_err(|e| e.to_string())?;

            self.conn
                .execute(
                    "UPDATE factures SET etat = 'PAYEE' WHERE id = ? AND solde_restant <= 0",
                    params![facture_id],
                )
                .map_err(|e| e.to_string())?;

            Ok(paiement_id)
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

    pub fn get_next_numero(conn: &Connection) -> Result<String, String> {
        Self::get_next_numero_static(conn)
    }

    fn get_next_numero_static(conn: &Connection) -> Result<String, String> {
        let max_num: Option<i32> = conn
            .query_row(
                "SELECT MAX(CAST(SUBSTR(numero, 5) AS INTEGER)) FROM factures",
                [],
                |row| row.get(0),
            )
            .unwrap_or(None);

        let next_num = max_num.unwrap_or(0) + 1;
        Ok(format!("FAC-{:06}", next_num))
    }

    fn get_next_recu_static(conn: &Connection) -> Result<String, String> {
        let max_num: Option<i32> = conn
            .query_row(
                "SELECT MAX(CAST(SUBSTR(numero_recu, 5) AS INTEGER)) FROM paiements",
                [],
                |row| row.get(0),
            )
            .unwrap_or(None);

        let next_num = max_num.unwrap_or(0) + 1;
        Ok(format!("REC-{:06}", next_num))
    }
}
