// use rusqlite::{params, Connection, OptionalExtension};

// use crate::{
//     models::{
//         CreateStockMouvementRequest, StockFilter, StockMouvement, StockMouvementFilter,
//         StockOverviewItem, StockOverviewResponse, StockSummary,
//     },
//     utils::{generate_uuid, now},
// };
// use crate::{
//     models::{
//         dto::stock_dto::{CreateStockMouvementRequest, StockFilter, StockMouvementFilter},
//         entities::stock::StockMouvement,
//         StockOverviewItem, StockOverviewResponse, StockSummary,
//     },
//     utils::{generate_uuid, now},
// };

#![allow(dead_code)]

use rusqlite::{params, Connection, OptionalExtension, Transaction};

use crate::{
    models::{
        dto::stock_dto::{
            AssignStockEmplacementRequest, CreateInventaireSessionRequest,
            CreateStockMouvementRequest, CreateStockTransferRequest, StockMouvementFilter,
            UpdateInventaireSessionRequest, UpsertInventaireLigneRequest,
        },
        entities::stock::{InventaireDetail, InventaireLigne, InventaireSession, StockMouvement},
        stock::{StockFilter, StockOverviewItem, StockOverviewResponse, StockSummary},
    },
    utils::{generate_uuid, now},
};

pub struct StockRepository<'a> {
    conn: &'a Connection,
}

impl<'a> StockRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn normalize_movement_type(value: &str) -> Result<String, String> {
        let normalized = value.trim().to_uppercase();

        match normalized.as_str() {
            "ENTREE" | "SORTIE" | "AJUSTEMENT" | "TRANSFERT" => Ok(normalized),
            _ => Err(
                "Type de mouvement invalide. Valeurs autorisées : ENTREE, SORTIE, AJUSTEMENT ou TRANSFERT"
                    .to_string(),
            ),
        }
    }

    fn upsert_stock(
        transaction: &Transaction<'_>,
        produit_id: i32,
        depot_id: i32,
        quantite: f64,
    ) -> Result<(), String> {
        transaction
            .execute(
                "
                INSERT INTO stock_actuel (
                    uuid,
                    produit_id,
                    depot_id,
                    quantite,
                    updated_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5)

                ON CONFLICT(produit_id, depot_id)
                DO UPDATE SET
                    quantite = excluded.quantite,
                    updated_at = excluded.updated_at
                ",
                params![generate_uuid(), produit_id, depot_id, quantite, now()],
            )
            .map_err(|error| error.to_string())?;

        Ok(())
    }

    fn insert_mouvement(
        transaction: &Transaction<'_>,
        produit_id: i32,
        depot_id: i32,
        lot_id: Option<i32>,
        emplacement_id: Option<i32>,
        movement_type: &str,
        quantite: f64,
        stock_before: f64,
        stock_after: f64,
        reference_document: Option<&str>,
    ) -> Result<(), String> {
        transaction
            .execute(
                "
                INSERT INTO stock_mouvements (
                    uuid,
                    produit_id,
                    depot_id,
                    lot_id,
                    emplacement_id,
                    type,
                    quantite,
                    stock_avant,
                    stock_apres,
                    reference_document,
                    created_at
                )
                VALUES (
                    ?1, ?2, ?3, ?4, ?5,
                    ?6, ?7, ?8, ?9, ?10, ?11
                )
                ",
                params![
                    generate_uuid(),
                    produit_id,
                    depot_id,
                    lot_id,
                    emplacement_id,
                    movement_type,
                    quantite,
                    stock_before,
                    stock_after,
                    reference_document
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    now(),
                ],
            )
            .map_err(|error| error.to_string())?;

        Ok(())
    }

    fn sync_product_quantity(transaction: &Transaction<'_>, produit_id: i32) -> Result<(), String> {
        transaction
            .execute(
                "
                UPDATE produits
                SET quantite = COALESCE(
                    (
                        SELECT SUM(sa.quantite)
                        FROM stock_actuel sa
                        WHERE sa.produit_id = ?1
                    ),
                    0
                )
                WHERE id = ?1
                ",
                params![produit_id],
            )
            .map_err(|error| error.to_string())?;

        Ok(())
    }

    fn produit_exists(&self, produit_id: i32) -> Result<bool, String> {
        self.conn
            .query_row(
                "
                SELECT EXISTS(
                    SELECT 1
                    FROM produits
                    WHERE id = ?1
                      AND deleted_at IS NULL
                )
                ",
                params![produit_id],
                |row| row.get::<_, i64>(0),
            )
            .map(|value| value == 1)
            .map_err(|error| error.to_string())
    }

    fn depot_exists(&self, depot_id: i32) -> Result<bool, String> {
        self.conn
            .query_row(
                "
                SELECT EXISTS(
                    SELECT 1
                    FROM depots
                    WHERE id = ?1
                      AND actif = 1
                      AND deleted_at IS NULL
                )
                ",
                params![depot_id],
                |row| row.get::<_, i64>(0),
            )
            .map(|value| value == 1)
            .map_err(|error| error.to_string())
    }

    fn current_stock(&self, produit_id: i32, depot_id: i32) -> Result<f64, String> {
        let stock = self
            .conn
            .query_row(
                "
                SELECT quantite
                FROM stock_actuel
                WHERE produit_id = ?1
                  AND depot_id = ?2
                LIMIT 1
                ",
                params![produit_id, depot_id],
                |row| row.get::<_, f64>(0),
            )
            .optional()
            .map_err(|error| error.to_string())?
            .unwrap_or(0.0);

        Ok(stock)
    }

    fn current_emplacement(
        &self,
        produit_id: i32,
        depot_id: i32,
        lot_id: Option<i32>,
    ) -> Result<Option<i32>, String> {
        if let Some(lot_id) = lot_id.filter(|id| *id > 0) {
            return self
                .conn
                .query_row(
                    "SELECT emplacement_id FROM stock_lots WHERE id = ?1 AND deleted_at IS NULL",
                    params![lot_id],
                    |row| row.get::<_, Option<i32>>(0),
                )
                .optional()
                .map(|value| value.flatten())
                .map_err(|error| error.to_string());
        }

        self.conn
            .query_row(
                "
                SELECT emplacement_id
                FROM stock_actuel
                WHERE produit_id = ?1 AND depot_id = ?2
                ",
                params![produit_id, depot_id],
                |row| row.get::<_, Option<i32>>(0),
            )
            .optional()
            .map(|value| value.flatten())
            .map_err(|error| error.to_string())
    }

    fn emplacement_valid(&self, emplacement_id: i32, depot_id: i32) -> Result<bool, String> {
        self.conn
            .query_row(
                "
                SELECT EXISTS(
                    SELECT 1 FROM depot_emplacements
                    WHERE id = ?1
                      AND depot_id = ?2
                      AND actif = 1
                      AND deleted_at IS NULL
                )
                ",
                params![emplacement_id, depot_id],
                |row| row.get::<_, i64>(0),
            )
            .map(|value| value == 1)
            .map_err(|error| error.to_string())
    }

    fn validate_lot_for_movement(
        &self,
        lot_id: i32,
        produit_id: i32,
        depot_id: i32,
    ) -> Result<f64, String> {
        self.conn
            .query_row(
                "
                SELECT quantite
                FROM stock_lots
                WHERE id = ?1
                  AND produit_id = ?2
                  AND depot_id = ?3
                  AND statut = 'ACTIF'
                  AND deleted_at IS NULL
                ",
                params![lot_id, produit_id, depot_id],
                |row| row.get::<_, f64>(0),
            )
            .optional()
            .map_err(|error| error.to_string())?
            .ok_or_else(|| "Lot/série invalide pour ce produit et ce dépôt".to_string())
    }

    pub fn overview(&self, filter: &StockFilter) -> Result<StockOverviewResponse, String> {
        let search = filter
            .search
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(|value| format!("%{}%", value.to_lowercase()));

        let mut statement = self
            .conn
            .prepare(
                "
                SELECT
                    p.id,
                    p.id AS produit_id,
                    p.reference,
                    p.nom,

                    p.depot_id,
                    d.nom AS depot_nom,

                    sa_location.emplacement_id,
                    emplacement.code AS emplacement_code,
                    emplacement.nom AS emplacement_nom,

                    u.nom AS unite_nom,
                    u.abreviation AS unite_abreviation,

                    COALESCE(
                        (
                            SELECT SUM(sa.quantite)
                            FROM stock_actuel sa
                            WHERE sa.produit_id = p.id
                              AND (
                                    ?2 IS NULL
                                    OR sa.depot_id = ?2
                                  )
                        ),
                        p.quantite,
                        0
                    ) AS quantite,

                    0 AS quantite_reservee,

                    COALESCE(
                        (
                            SELECT SUM(sa.quantite)
                            FROM stock_actuel sa
                            WHERE sa.produit_id = p.id
                              AND (
                                    ?2 IS NULL
                                    OR sa.depot_id = ?2
                                  )
                        ),
                        p.quantite,
                        0
                    ) AS disponible,

                    COALESCE(p.prix_achat, 0) AS prix_achat,
                    COALESCE(p.prix_achat, 0) AS cmup,

                    COALESCE(
                        (
                            SELECT SUM(sa.quantite)
                            FROM stock_actuel sa
                            WHERE sa.produit_id = p.id
                              AND (
                                    ?2 IS NULL
                                    OR sa.depot_id = ?2
                                  )
                        ),
                        p.quantite,
                        0
                    ) * COALESCE(p.prix_achat, 0)
                    AS valeur_stock,

                    COALESCE(p.seuil_min, 0) AS seuil_min,

                    CASE
                        WHEN COALESCE(
                            (
                                SELECT SUM(sa.quantite)
                                FROM stock_actuel sa
                                WHERE sa.produit_id = p.id
                                  AND (
                                        ?2 IS NULL
                                        OR sa.depot_id = ?2
                                      )
                            ),
                            p.quantite,
                            0
                        ) <= COALESCE(p.seuil_min, 0)
                        THEN 1
                        ELSE 0
                    END AS alerte,

                    CASE
                        WHEN COALESCE(
                            (
                                SELECT SUM(sa.quantite)
                                FROM stock_actuel sa
                                WHERE sa.produit_id = p.id
                                  AND (
                                        ?2 IS NULL
                                        OR sa.depot_id = ?2
                                      )
                            ),
                            p.quantite,
                            0
                        ) <= 0
                        THEN 1
                        ELSE 0
                    END AS rupture,

                    p.actif

                FROM produits p

                LEFT JOIN depots d
                    ON d.id = p.depot_id

                LEFT JOIN stock_actuel sa_location
                    ON sa_location.produit_id = p.id
                   AND sa_location.depot_id = p.depot_id

                LEFT JOIN depot_emplacements emplacement
                    ON emplacement.id = sa_location.emplacement_id

                LEFT JOIN unites u
                    ON u.id = p.unite_id

                WHERE p.deleted_at IS NULL

                  AND (
                        ?1 IS NULL
                        OR LOWER(p.nom) LIKE ?1
                        OR LOWER(p.reference) LIKE ?1
                        OR LOWER(COALESCE(p.code_barre, '')) LIKE ?1
                      )

                  AND (
                        ?3 IS NULL
                        OR p.actif = ?3
                      )

                ORDER BY
                    alerte DESC,
                    p.nom ASC
                ",
            )
            .map_err(|error| error.to_string())?;

        let rows = statement
            .query_map(
                params![
                    search,
                    filter.depot_id,
                    filter.actif.map(|value| if value { 1 } else { 0 }),
                ],
                |row| {
                    Ok(StockOverviewItem {
                        id: row.get(0)?,
                        produit_id: row.get(1)?,
                        reference: row.get(2)?,
                        nom: row.get(3)?,

                        depot_id: row.get(4)?,
                        depot_nom: row.get(5)?,
                        emplacement_id: row.get(6)?,
                        emplacement_code: row.get(7)?,
                        emplacement_nom: row.get(8)?,

                        unite_nom: row.get(9)?,
                        unite_abreviation: row.get(10)?,

                        quantite: row.get(11)?,
                        quantite_reservee: row.get(12)?,
                        disponible: row.get(13)?,

                        prix_achat: row.get(14)?,
                        cmup: row.get(15)?,
                        valeur_stock: row.get(16)?,

                        seuil_min: row.get(17)?,
                        alerte: row.get::<_, i64>(18)? == 1,
                        rupture: row.get::<_, i64>(19)? == 1,

                        actif: row.get::<_, i64>(20)? == 1,
                    })
                },
            )
            .map_err(|error| error.to_string())?;

        let mut data = Vec::new();

        for row in rows {
            let item = row.map_err(|error| error.to_string())?;

            if filter.alerte == Some(true) && !item.alerte {
                continue;
            }

            if filter.rupture == Some(true) && !item.rupture {
                continue;
            }

            data.push(item);
        }

        let summary = StockSummary {
            total_produits: data.len() as i64,

            total_quantite: data.iter().map(|item| item.quantite).sum(),

            total_valeur: data.iter().map(|item| item.valeur_stock).sum(),

            nb_alertes: data.iter().filter(|item| item.alerte).count() as i64,

            nb_ruptures: data.iter().filter(|item| item.rupture).count() as i64,
        };

        Ok(StockOverviewResponse { data, summary })
    }

    pub fn alertes(&self) -> Result<Vec<StockOverviewItem>, String> {
        let result = self.overview(&StockFilter {
            alerte: Some(true),
            actif: Some(true),
            ..StockFilter::default()
        })?;

        Ok(result.data)
    }

    pub fn create_mouvement(&self, request: &CreateStockMouvementRequest) -> Result<i32, String> {
        if request.produit_id <= 0 {
            return Err("Produit invalide".to_string());
        }

        let depot_id = request
            .depot_id
            .filter(|id| *id > 0)
            .ok_or_else(|| "Le dépôt est obligatoire".to_string())?;

        if request.quantite < 0.0 {
            return Err("La quantité ne peut pas être négative".to_string());
        }

        if !self.produit_exists(request.produit_id)? {
            return Err("Produit introuvable".to_string());
        }

        if !self.depot_exists(depot_id)? {
            return Err("Dépôt introuvable ou inactif".to_string());
        }

        let movement_type = Self::normalize_movement_type(&request.r#type)?;

        let stock_before = self.current_stock(request.produit_id, depot_id)?;
        let lot_before = match request.lot_id {
            Some(lot_id) if lot_id > 0 => {
                Some(self.validate_lot_for_movement(lot_id, request.produit_id, depot_id)?)
            }
            _ => None,
        };
        let movement_emplacement_id =
            self.current_emplacement(request.produit_id, depot_id, request.lot_id)?;

        let stock_after = match movement_type.as_str() {
            "ENTREE" => stock_before + request.quantite,

            "SORTIE" => {
                if request.quantite <= 0.0 {
                    return Err("La quantité de sortie doit être supérieure à zéro".to_string());
                }

                if request.quantite > stock_before {
                    return Err(format!(
                        "Stock insuffisant. Stock disponible : {}",
                        stock_before
                    ));
                }

                stock_before - request.quantite
            }

            "AJUSTEMENT" => request.quantite,

            _ => return Err("Type de mouvement invalide".to_string()),
        };

        let transaction = self
            .conn
            .unchecked_transaction()
            .map_err(|error| error.to_string())?;

        if let (Some(lot_id), Some(lot_before)) = (request.lot_id, lot_before) {
            let lot_after = match movement_type.as_str() {
                "ENTREE" => lot_before + request.quantite,
                "SORTIE" => {
                    if request.quantite > lot_before {
                        return Err(format!(
                            "Quantité lot insuffisante. Disponible lot : {}",
                            lot_before
                        ));
                    }
                    lot_before - request.quantite
                }
                "AJUSTEMENT" => request.quantite,
                _ => lot_before,
            };

            transaction
                .execute(
                    "
                    UPDATE stock_lots
                    SET quantite = ?1
                    WHERE id = ?2
                    ",
                    params![lot_after, lot_id],
                )
                .map_err(|error| error.to_string())?;
        }

        transaction
            .execute(
                "
                INSERT INTO stock_actuel (
                    uuid,
                    produit_id,
                    depot_id,
                    quantite,
                    updated_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5)

                ON CONFLICT(produit_id, depot_id)
                DO UPDATE SET
                    quantite = excluded.quantite,
                    updated_at = excluded.updated_at
                ",
                params![
                    generate_uuid(),
                    request.produit_id,
                    depot_id,
                    stock_after,
                    now(),
                ],
            )
            .map_err(|error| error.to_string())?;

        transaction
            .execute(
                "
                INSERT INTO stock_mouvements (
                    uuid,
                    produit_id,
                    depot_id,
                    lot_id,
                    emplacement_id,
                    type,
                    quantite,
                    stock_avant,
                    stock_apres,
                    reference_document,
                    created_at
                )
                VALUES (
                    ?1, ?2, ?3, ?4, ?5,
                    ?6, ?7, ?8, ?9, ?10, ?11
                )
                ",
                params![
                    generate_uuid(),
                    request.produit_id,
                    depot_id,
                    request.lot_id.filter(|id| *id > 0),
                    movement_emplacement_id,
                    movement_type,
                    request.quantite,
                    stock_before,
                    stock_after,
                    request
                        .reference_document
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    now(),
                ],
            )
            .map_err(|error| error.to_string())?;

        /*
         * Synchronisation temporaire avec produits.quantite.
         * La somme de tous les dépôts devient la quantité globale.
         */
        transaction
            .execute(
                "
                UPDATE produits
                SET quantite = COALESCE(
                    (
                        SELECT SUM(sa.quantite)
                        FROM stock_actuel sa
                        WHERE sa.produit_id = ?1
                    ),
                    0
                )
                WHERE id = ?1
                ",
                params![request.produit_id],
            )
            .map_err(|error| error.to_string())?;

        let movement_id = transaction.last_insert_rowid() as i32;

        transaction.commit().map_err(|error| error.to_string())?;

        Ok(movement_id)
    }

    pub fn create_transfer(&self, request: &CreateStockTransferRequest) -> Result<(), String> {
        if request.produit_id <= 0 {
            return Err("Produit invalide".to_string());
        }

        if request.depot_source_id <= 0 || request.depot_destination_id <= 0 {
            return Err("Les dépôts source et destination sont obligatoires".to_string());
        }

        if request.depot_source_id == request.depot_destination_id {
            return Err("Les dépôts source et destination doivent être différents".to_string());
        }

        if request.quantite <= 0.0 {
            return Err("La quantité à transférer doit être supérieure à zéro".to_string());
        }

        if !self.produit_exists(request.produit_id)? {
            return Err("Produit introuvable".to_string());
        }

        if !self.depot_exists(request.depot_source_id)? {
            return Err("Dépôt source introuvable ou inactif".to_string());
        }

        if !self.depot_exists(request.depot_destination_id)? {
            return Err("Dépôt destination introuvable ou inactif".to_string());
        }

        if let Some(emplacement_id) = request.emplacement_source_id {
            if !self.emplacement_valid(emplacement_id, request.depot_source_id)? {
                return Err("Emplacement source invalide pour ce dépôt".to_string());
            }
        }

        if let Some(emplacement_id) = request.emplacement_destination_id {
            if !self.emplacement_valid(emplacement_id, request.depot_destination_id)? {
                return Err("Emplacement destination invalide pour ce dépôt".to_string());
            }
        }

        let source_before = self.current_stock(request.produit_id, request.depot_source_id)?;

        if request.quantite > source_before {
            return Err(format!(
                "Stock source insuffisant. Stock disponible : {}",
                source_before
            ));
        }

        let destination_before =
            self.current_stock(request.produit_id, request.depot_destination_id)?;
        let source_after = source_before - request.quantite;
        let destination_after = destination_before + request.quantite;

        let source_lot = match request.lot_id.filter(|id| *id > 0) {
            Some(lot_id) => Some(
                self.conn
                    .query_row(
                        "
                        SELECT quantite, numero_lot, numero_serie, date_expiration, statut, notes, emplacement_id
                        FROM stock_lots
                        WHERE id = ?1
                          AND produit_id = ?2
                          AND depot_id = ?3
                          AND statut = 'ACTIF'
                          AND deleted_at IS NULL
                        ",
                        params![lot_id, request.produit_id, request.depot_source_id],
                        |row| {
                            Ok((
                                row.get::<_, f64>(0)?,
                                row.get::<_, Option<String>>(1)?,
                                row.get::<_, Option<String>>(2)?,
                                row.get::<_, Option<String>>(3)?,
                                row.get::<_, String>(4)?,
                                row.get::<_, Option<String>>(5)?,
                                row.get::<_, Option<i32>>(6)?,
                            ))
                        },
                    )
                    .optional()
                    .map_err(|error| error.to_string())?
                    .ok_or_else(|| "Lot/série source invalide".to_string())?,
            ),
            None => None,
        };

        if let Some((source_lot_quantity, _, _, _, _, _, source_lot_emplacement_id)) = &source_lot {
            if request.quantite > *source_lot_quantity {
                return Err(format!(
                    "Quantité lot insuffisante. Disponible lot : {}",
                    source_lot_quantity
                ));
            }

            if let Some(emplacement_source_id) = request.emplacement_source_id {
                if source_lot_emplacement_id != &Some(emplacement_source_id) {
                    return Err(
                        "Le lot sélectionné n'est pas dans l'emplacement source choisi".to_string(),
                    );
                }
            }
        }

        let transaction = self
            .conn
            .unchecked_transaction()
            .map_err(|error| error.to_string())?;

        Self::upsert_stock(
            &transaction,
            request.produit_id,
            request.depot_source_id,
            source_after,
        )?;
        Self::upsert_stock(
            &transaction,
            request.produit_id,
            request.depot_destination_id,
            destination_after,
        )?;

        if let Some(emplacement_id) = request.emplacement_destination_id {
            transaction
                .execute(
                    "
                    UPDATE stock_actuel
                    SET emplacement_id = ?1
                    WHERE produit_id = ?2 AND depot_id = ?3
                    ",
                    params![
                        emplacement_id,
                        request.produit_id,
                        request.depot_destination_id
                    ],
                )
                .map_err(|error| error.to_string())?;
        }

        let mut destination_lot_id = None;
        if let Some((
            source_lot_quantity,
            numero_lot,
            numero_serie,
            date_expiration,
            statut,
            notes,
            _,
        )) = source_lot
        {
            let source_lot_id = request
                .lot_id
                .expect("lot_id exists when source_lot exists");
            transaction
                .execute(
                    "UPDATE stock_lots SET quantite = ?1 WHERE id = ?2",
                    params![source_lot_quantity - request.quantite, source_lot_id],
                )
                .map_err(|error| error.to_string())?;

            let existing_destination_lot_id = transaction
                .query_row(
                    "
                    SELECT id
                    FROM stock_lots
                    WHERE produit_id = ?1
                      AND depot_id = ?2
                      AND COALESCE(emplacement_id, -1) = COALESCE(?3, -1)
                      AND COALESCE(numero_lot, '') = COALESCE(?4, '')
                      AND COALESCE(numero_serie, '') = COALESCE(?5, '')
                      AND deleted_at IS NULL
                    LIMIT 1
                    ",
                    params![
                        request.produit_id,
                        request.depot_destination_id,
                        request.emplacement_destination_id,
                        numero_lot,
                        numero_serie,
                    ],
                    |row| row.get::<_, i32>(0),
                )
                .optional()
                .map_err(|error| error.to_string())?;

            let lot_id = if let Some(existing_id) = existing_destination_lot_id {
                transaction
                    .execute(
                        "UPDATE stock_lots SET quantite = quantite + ?1, statut = 'ACTIF' WHERE id = ?2",
                        params![request.quantite, existing_id],
                    )
                    .map_err(|error| error.to_string())?;
                existing_id
            } else {
                transaction
                    .execute(
                        "
                        INSERT INTO stock_lots (
                            uuid, produit_id, depot_id, emplacement_id, numero_lot, numero_serie,
                            quantite, date_expiration, statut, notes, created_at
                        )
                        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
                        ",
                        params![
                            generate_uuid(),
                            request.produit_id,
                            request.depot_destination_id,
                            request.emplacement_destination_id,
                            numero_lot,
                            numero_serie,
                            request.quantite,
                            date_expiration,
                            statut,
                            notes,
                            now(),
                        ],
                    )
                    .map_err(|error| error.to_string())?;
                transaction.last_insert_rowid() as i32
            };

            destination_lot_id = Some(lot_id);
        }

        Self::insert_mouvement(
            &transaction,
            request.produit_id,
            request.depot_source_id,
            request.lot_id.filter(|id| *id > 0),
            request.emplacement_source_id,
            "TRANSFERT",
            request.quantite,
            source_before,
            source_after,
            request.reference_document.as_deref(),
        )?;
        Self::insert_mouvement(
            &transaction,
            request.produit_id,
            request.depot_destination_id,
            destination_lot_id.or(request.lot_id.filter(|id| *id > 0)),
            request.emplacement_destination_id,
            "TRANSFERT",
            request.quantite,
            destination_before,
            destination_after,
            request.reference_document.as_deref(),
        )?;

        Self::sync_product_quantity(&transaction, request.produit_id)?;

        transaction.commit().map_err(|error| error.to_string())?;

        Ok(())
    }

    pub fn assign_emplacement(
        &self,
        request: &AssignStockEmplacementRequest,
    ) -> Result<(), String> {
        if request.produit_id <= 0 || request.depot_id <= 0 {
            return Err("Produit et dépôt obligatoires".to_string());
        }

        if !self.produit_exists(request.produit_id)? {
            return Err("Produit introuvable".to_string());
        }

        if !self.depot_exists(request.depot_id)? {
            return Err("Dépôt introuvable ou inactif".to_string());
        }

        if let Some(emplacement_id) = request.emplacement_id {
            let valid = self
                .conn
                .query_row(
                    "
                    SELECT EXISTS(
                        SELECT 1 FROM depot_emplacements
                        WHERE id = ?1
                          AND depot_id = ?2
                          AND actif = 1
                          AND deleted_at IS NULL
                    )
                    ",
                    params![emplacement_id, request.depot_id],
                    |row| row.get::<_, i64>(0),
                )
                .map_err(|error| error.to_string())?
                == 1;

            if !valid {
                return Err("Emplacement invalide pour ce dépôt".to_string());
            }
        }

        let current_quantity = self.current_stock(request.produit_id, request.depot_id)?;
        self.conn
            .execute(
                "
                INSERT INTO stock_actuel (uuid, produit_id, depot_id, quantite, emplacement_id, updated_at)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                ON CONFLICT(produit_id, depot_id)
                DO UPDATE SET emplacement_id = excluded.emplacement_id,
                              updated_at = excluded.updated_at
                ",
                params![
                    generate_uuid(),
                    request.produit_id,
                    request.depot_id,
                    current_quantity,
                    request.emplacement_id,
                    now(),
                ],
            )
            .map_err(|error| error.to_string())?;

        Ok(())
    }

    pub fn create_inventaire_session(
        &self,
        request: &CreateInventaireSessionRequest,
    ) -> Result<i32, String> {
        if request.depot_id <= 0 {
            return Err("Dépôt obligatoire".to_string());
        }

        if !self.depot_exists(request.depot_id)? {
            return Err("Dépôt introuvable ou inactif".to_string());
        }

        self.conn
            .execute(
                "
                INSERT INTO inventaire_sessions (uuid, depot_id, user_id, statut, notes, created_at)
                VALUES (?1, ?2, ?3, 'BROUILLON', ?4, ?5)
                ",
                params![
                    generate_uuid(),
                    request.depot_id,
                    request.user_id,
                    request
                        .notes
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    now(),
                ],
            )
            .map_err(|error| error.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn inventaire_sessions(&self) -> Result<Vec<InventaireSession>, String> {
        let mut statement = self
            .conn
            .prepare(
                "
                SELECT
                    s.id,
                    s.uuid,
                    s.depot_id,
                    d.nom AS depot_nom,
                    s.user_id,
                    s.statut,
                    s.notes,
                    s.created_at,
                    s.validated_at,
                    COUNT(l.id) AS lignes_count,
                    COALESCE(SUM(CASE WHEN ABS(l.ecart) > 0.000001 THEN 1 ELSE 0 END), 0) AS ecarts_count
                FROM inventaire_sessions s
                LEFT JOIN depots d ON d.id = s.depot_id
                LEFT JOIN inventaire_lignes l ON l.session_id = s.id
                GROUP BY s.id
                ORDER BY s.id DESC
                ",
            )
            .map_err(|error| error.to_string())?;

        let rows = statement
            .query_map([], |row| {
                Ok(InventaireSession {
                    id: row.get(0)?,
                    uuid: row.get(1)?,
                    depot_id: row.get(2)?,
                    depot_nom: row.get(3)?,
                    user_id: row.get(4)?,
                    statut: row.get(5)?,
                    notes: row.get(6)?,
                    created_at: row.get(7)?,
                    validated_at: row.get(8)?,
                    lignes_count: row.get(9)?,
                    ecarts_count: row.get(10)?,
                })
            })
            .map_err(|error| error.to_string())?;

        let mut result = Vec::new();
        for row in rows {
            result.push(row.map_err(|error| error.to_string())?);
        }

        Ok(result)
    }

    pub fn update_inventaire_session(
        &self,
        request: &UpdateInventaireSessionRequest,
    ) -> Result<(), String> {
        if request.id <= 0 || request.depot_id <= 0 {
            return Err("Session et dépôt obligatoires".to_string());
        }

        if !self.depot_exists(request.depot_id)? {
            return Err("Dépôt introuvable ou inactif".to_string());
        }

        let session = self.get_inventaire_session(request.id)?;
        if session.statut != "BROUILLON" {
            return Err("Impossible de modifier un inventaire validé".to_string());
        }

        if session.depot_id != request.depot_id && session.lignes_count > 0 {
            return Err(
                "Impossible de changer le dépôt après saisie des lignes. Créez une nouvelle session."
                    .to_string(),
            );
        }

        self.conn
            .execute(
                "
                UPDATE inventaire_sessions
                SET depot_id = ?1, notes = ?2
                WHERE id = ?3
                ",
                params![
                    request.depot_id,
                    request
                        .notes
                        .as_deref()
                        .map(str::trim)
                        .filter(|value| !value.is_empty()),
                    request.id,
                ],
            )
            .map_err(|error| error.to_string())?;

        Ok(())
    }

    fn get_inventaire_session(&self, session_id: i32) -> Result<InventaireSession, String> {
        self.conn
            .query_row(
                "
                SELECT
                    s.id,
                    s.uuid,
                    s.depot_id,
                    d.nom AS depot_nom,
                    s.user_id,
                    s.statut,
                    s.notes,
                    s.created_at,
                    s.validated_at,
                    COUNT(l.id) AS lignes_count,
                    COALESCE(SUM(CASE WHEN ABS(l.ecart) > 0.000001 THEN 1 ELSE 0 END), 0) AS ecarts_count
                FROM inventaire_sessions s
                LEFT JOIN depots d ON d.id = s.depot_id
                LEFT JOIN inventaire_lignes l ON l.session_id = s.id
                WHERE s.id = ?1
                GROUP BY s.id
                ",
                params![session_id],
                |row| {
                    Ok(InventaireSession {
                        id: row.get(0)?,
                        uuid: row.get(1)?,
                        depot_id: row.get(2)?,
                        depot_nom: row.get(3)?,
                        user_id: row.get(4)?,
                        statut: row.get(5)?,
                        notes: row.get(6)?,
                        created_at: row.get(7)?,
                        validated_at: row.get(8)?,
                        lignes_count: row.get(9)?,
                        ecarts_count: row.get(10)?,
                    })
                },
            )
            .optional()
            .map_err(|error| error.to_string())?
            .ok_or_else(|| "Session d'inventaire introuvable".to_string())
    }

    pub fn inventaire_detail(&self, session_id: i32) -> Result<InventaireDetail, String> {
        let session = self.get_inventaire_session(session_id)?;

        let mut statement = self
            .conn
            .prepare(
                "
                SELECT
                    l.id,
                    l.uuid,
                    l.session_id,
                    l.produit_id,
                    p.reference,
                    p.nom,
                    l.quantite_systeme,
                    l.quantite_comptee,
                    l.ecart,
                    l.created_at
                FROM inventaire_lignes l
                INNER JOIN produits p ON p.id = l.produit_id
                WHERE l.session_id = ?1
                ORDER BY p.nom ASC
                ",
            )
            .map_err(|error| error.to_string())?;

        let rows = statement
            .query_map(params![session_id], |row| {
                Ok(InventaireLigne {
                    id: row.get(0)?,
                    uuid: row.get(1)?,
                    session_id: row.get(2)?,
                    produit_id: row.get(3)?,
                    produit_reference: row.get(4)?,
                    produit_nom: row.get(5)?,
                    quantite_systeme: row.get(6)?,
                    quantite_comptee: row.get(7)?,
                    ecart: row.get(8)?,
                    created_at: row.get(9)?,
                })
            })
            .map_err(|error| error.to_string())?;

        let mut lignes = Vec::new();
        for row in rows {
            lignes.push(row.map_err(|error| error.to_string())?);
        }

        Ok(InventaireDetail { session, lignes })
    }

    pub fn upsert_inventaire_ligne(
        &self,
        request: &UpsertInventaireLigneRequest,
    ) -> Result<(), String> {
        if request.session_id <= 0 || request.produit_id <= 0 {
            return Err("Session et produit obligatoires".to_string());
        }

        if request.quantite_comptee < 0.0 {
            return Err("La quantité comptée ne peut pas être négative".to_string());
        }

        let session = self.get_inventaire_session(request.session_id)?;
        if session.statut != "BROUILLON" {
            return Err("Impossible de modifier un inventaire validé".to_string());
        }

        if !self.produit_exists(request.produit_id)? {
            return Err("Produit introuvable".to_string());
        }

        let quantite_systeme = self.current_stock(request.produit_id, session.depot_id)?;
        let ecart = request.quantite_comptee - quantite_systeme;

        self.conn
            .execute(
                "
                INSERT INTO inventaire_lignes (
                    uuid,
                    session_id,
                    produit_id,
                    quantite_systeme,
                    quantite_comptee,
                    ecart,
                    created_at
                )
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
                ON CONFLICT(session_id, produit_id)
                DO UPDATE SET
                    quantite_systeme = excluded.quantite_systeme,
                    quantite_comptee = excluded.quantite_comptee,
                    ecart = excluded.ecart
                ",
                params![
                    generate_uuid(),
                    request.session_id,
                    request.produit_id,
                    quantite_systeme,
                    request.quantite_comptee,
                    ecart,
                    now(),
                ],
            )
            .map_err(|error| error.to_string())?;

        Ok(())
    }

    pub fn validate_inventaire_session(&self, session_id: i32) -> Result<(), String> {
        let session = self.get_inventaire_session(session_id)?;

        if session.statut != "BROUILLON" {
            return Err("Cette session est déjà validée".to_string());
        }

        let detail = self.inventaire_detail(session_id)?;
        if detail.lignes.is_empty() {
            return Err("Ajoutez au moins une ligne avant validation".to_string());
        }

        let transaction = self
            .conn
            .unchecked_transaction()
            .map_err(|error| error.to_string())?;

        let reference = format!("INV-{}", session_id);
        for ligne in detail.lignes {
            if ligne.ecart.abs() <= 0.000001 {
                continue;
            }

            let stock_before = ligne.quantite_systeme;
            let stock_after = ligne.quantite_comptee;

            Self::upsert_stock(
                &transaction,
                ligne.produit_id,
                session.depot_id,
                stock_after,
            )?;
            Self::insert_mouvement(
                &transaction,
                ligne.produit_id,
                session.depot_id,
                None,
                None,
                "AJUSTEMENT",
                ligne.ecart,
                stock_before,
                stock_after,
                Some(reference.as_str()),
            )?;
            Self::sync_product_quantity(&transaction, ligne.produit_id)?;
        }

        transaction
            .execute(
                "
                UPDATE inventaire_sessions
                SET statut = 'VALIDE', validated_at = ?1
                WHERE id = ?2
                ",
                params![now(), session_id],
            )
            .map_err(|error| error.to_string())?;

        transaction.commit().map_err(|error| error.to_string())?;

        Ok(())
    }

    pub fn mouvements(
        &self,
        produit_id: i32,
        filter: &StockMouvementFilter,
    ) -> Result<Vec<StockMouvement>, String> {
        let movement_type = filter
            .r#type
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_uppercase);

        let limit = filter.limit.unwrap_or(100).clamp(1, 500);

        let mut statement = self
            .conn
            .prepare(
                "
                SELECT
                    sm.id,
                    sm.uuid,

                    sm.produit_id,
                    p.nom AS produit_nom,
                    p.reference AS produit_reference,

                    sm.depot_id,
                    d.nom AS depot_nom,

                    sm.lot_id,
                    lot.numero_lot,
                    lot.numero_serie,

                    sm.emplacement_id,
                    emplacement.code,
                    emplacement.nom,

                    sm.type,
                    sm.quantite,

                    sm.stock_avant,
                    sm.stock_apres,

                    sm.reference_document,
                    sm.created_at

                FROM stock_mouvements sm

                LEFT JOIN produits p
                    ON p.id = sm.produit_id

                LEFT JOIN depots d
                    ON d.id = sm.depot_id

                LEFT JOIN stock_lots lot
                    ON lot.id = sm.lot_id

                LEFT JOIN depot_emplacements emplacement
                    ON emplacement.id = sm.emplacement_id

                WHERE sm.produit_id = ?1

                  AND (
                        ?2 IS NULL
                        OR sm.type = ?2
                      )

                  AND (
                        ?3 IS NULL
                        OR sm.depot_id = ?3
                      )

                  AND (
                        ?4 IS NULL
                        OR DATE(sm.created_at) >= DATE(?4)
                      )

                  AND (
                        ?5 IS NULL
                        OR DATE(sm.created_at) <= DATE(?5)
                      )

                ORDER BY sm.id DESC

                LIMIT ?6
                ",
            )
            .map_err(|error| error.to_string())?;

        let rows = statement
            .query_map(
                params![
                    produit_id,
                    movement_type,
                    filter.depot_id,
                    filter.date_debut,
                    filter.date_fin,
                    limit,
                ],
                |row| {
                    Ok(StockMouvement {
                        id: row.get(0)?,
                        uuid: row.get(1)?,

                        produit_id: row.get(2)?,
                        produit_nom: row.get(3)?,
                        produit_reference: row.get(4)?,

                        depot_id: row.get(5)?,
                        depot_nom: row.get(6)?,
                        lot_id: row.get(7)?,
                        numero_lot: row.get(8)?,
                        numero_serie: row.get(9)?,
                        emplacement_id: row.get(10)?,
                        emplacement_code: row.get(11)?,
                        emplacement_nom: row.get(12)?,

                        r#type: row.get(13)?,
                        quantite: row.get(14)?,

                        stock_avant: row.get(15)?,
                        stock_apres: row.get(16)?,

                        reference_document: row.get(17)?,
                        created_at: row.get(18)?,
                    })
                },
            )
            .map_err(|error| error.to_string())?;

        let mut result = Vec::new();

        for row in rows {
            result.push(row.map_err(|error| error.to_string())?);
        }

        Ok(result)
    }

    pub fn all_mouvements(
        &self,
        filter: &StockMouvementFilter,
    ) -> Result<Vec<StockMouvement>, String> {
        let movement_type = filter
            .r#type
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_uppercase);
        let limit = filter.limit.unwrap_or(100).clamp(1, 500);

        let mut statement = self
            .conn
            .prepare(
                "
                SELECT
                    sm.id,
                    sm.uuid,
                    sm.produit_id,
                    p.nom AS produit_nom,
                    p.reference AS produit_reference,
                    sm.depot_id,
                    d.nom AS depot_nom,
                    sm.lot_id,
                    lot.numero_lot,
                    lot.numero_serie,
                    sm.emplacement_id,
                    emplacement.code,
                    emplacement.nom,
                    sm.type,
                    sm.quantite,
                    sm.stock_avant,
                    sm.stock_apres,
                    sm.reference_document,
                    sm.created_at
                FROM stock_mouvements sm
                LEFT JOIN produits p ON p.id = sm.produit_id
                LEFT JOIN depots d ON d.id = sm.depot_id
                LEFT JOIN stock_lots lot ON lot.id = sm.lot_id
                LEFT JOIN depot_emplacements emplacement ON emplacement.id = sm.emplacement_id
                WHERE (?1 IS NULL OR sm.produit_id = ?1)
                  AND (?2 IS NULL OR sm.type = ?2)
                  AND (?3 IS NULL OR sm.depot_id = ?3)
                  AND (?4 IS NULL OR sm.emplacement_id = ?4)
                  AND (?5 IS NULL OR DATE(sm.created_at) >= DATE(?5))
                  AND (?6 IS NULL OR DATE(sm.created_at) <= DATE(?6))
                ORDER BY sm.id DESC
                LIMIT ?7
                ",
            )
            .map_err(|error| error.to_string())?;

        let rows = statement
            .query_map(
                params![
                    filter.produit_id,
                    movement_type,
                    filter.depot_id,
                    filter.emplacement_id,
                    filter.date_debut,
                    filter.date_fin,
                    limit,
                ],
                |row| {
                    Ok(StockMouvement {
                        id: row.get(0)?,
                        uuid: row.get(1)?,
                        produit_id: row.get(2)?,
                        produit_nom: row.get(3)?,
                        produit_reference: row.get(4)?,
                        depot_id: row.get(5)?,
                        depot_nom: row.get(6)?,
                        lot_id: row.get(7)?,
                        numero_lot: row.get(8)?,
                        numero_serie: row.get(9)?,
                        emplacement_id: row.get(10)?,
                        emplacement_code: row.get(11)?,
                        emplacement_nom: row.get(12)?,
                        r#type: row.get(13)?,
                        quantite: row.get(14)?,
                        stock_avant: row.get(15)?,
                        stock_apres: row.get(16)?,
                        reference_document: row.get(17)?,
                        created_at: row.get(18)?,
                    })
                },
            )
            .map_err(|error| error.to_string())?;

        let mut result = Vec::new();
        for row in rows {
            result.push(row.map_err(|error| error.to_string())?);
        }

        Ok(result)
    }
}
