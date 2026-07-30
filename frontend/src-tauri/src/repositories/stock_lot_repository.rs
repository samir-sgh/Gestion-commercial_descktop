use rusqlite::{params, Connection};

use crate::{
    models::{CreateStockLotRequest, StockLot, StockLotFilter, UpdateStockLotRequest},
    utils::{generate_uuid, now},
};

pub struct StockLotRepository<'a> {
    conn: &'a Connection,
}

impl<'a> StockLotRepository<'a> {
    pub fn new(conn: &'a Connection) -> Self {
        Self { conn }
    }

    fn clean_text(value: Option<&str>) -> Option<String> {
        value
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(String::from)
    }

    fn normalize_status(value: Option<&str>) -> String {
        match value.map(str::trim).filter(|value| !value.is_empty()) {
            Some(value) => value.to_uppercase(),
            None => "ACTIF".to_string(),
        }
    }

    fn validate_common(
        &self,
        produit_id: i32,
        depot_id: i32,
        emplacement_id: Option<i32>,
        numero_lot: Option<&str>,
        numero_serie: Option<&str>,
        quantite: f64,
    ) -> Result<(), String> {
        if produit_id <= 0 || depot_id <= 0 {
            return Err("Produit et dépôt obligatoires".to_string());
        }

        if quantite < 0.0 {
            return Err("La quantité ne peut pas être négative".to_string());
        }

        if Self::clean_text(numero_lot).is_none() && Self::clean_text(numero_serie).is_none() {
            return Err("Numéro de lot ou numéro de série obligatoire".to_string());
        }

        let produit_exists = self
            .conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM produits WHERE id = ?1 AND deleted_at IS NULL)",
                params![produit_id],
                |row| row.get::<_, i64>(0),
            )
            .map_err(|error| error.to_string())?
            == 1;
        if !produit_exists {
            return Err("Produit introuvable".to_string());
        }

        let depot_exists = self
            .conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM depots WHERE id = ?1 AND actif = 1 AND deleted_at IS NULL)",
                params![depot_id],
                |row| row.get::<_, i64>(0),
            )
            .map_err(|error| error.to_string())?
            == 1;
        if !depot_exists {
            return Err("Dépôt introuvable ou inactif".to_string());
        }

        if let Some(emplacement_id) = emplacement_id {
            let valid = self
                .conn
                .query_row(
                    "
                    SELECT EXISTS(
                        SELECT 1 FROM depot_emplacements
                        WHERE id = ?1 AND depot_id = ?2 AND actif = 1 AND deleted_at IS NULL
                    )
                    ",
                    params![emplacement_id, depot_id],
                    |row| row.get::<_, i64>(0),
                )
                .map_err(|error| error.to_string())?
                == 1;
            if !valid {
                return Err("Emplacement invalide pour ce dépôt".to_string());
            }
        }

        Ok(())
    }

    pub fn list(&self, filter: &StockLotFilter) -> Result<Vec<StockLot>, String> {
        let search = filter
            .search
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(|value| format!("%{}%", value.to_lowercase()));
        let status = filter
            .statut
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_uppercase);

        let mut statement = self
            .conn
            .prepare(
                "
                SELECT
                    l.id,
                    l.uuid,
                    l.produit_id,
                    p.reference,
                    p.nom,
                    l.depot_id,
                    d.nom,
                    l.emplacement_id,
                    e.code,
                    e.nom,
                    l.numero_lot,
                    l.numero_serie,
                    l.quantite,
                    l.date_expiration,
                    l.statut,
                    l.notes,
                    l.created_at
                FROM stock_lots l
                INNER JOIN produits p ON p.id = l.produit_id
                INNER JOIN depots d ON d.id = l.depot_id
                LEFT JOIN depot_emplacements e ON e.id = l.emplacement_id
                WHERE l.deleted_at IS NULL
                  AND (?1 IS NULL OR l.produit_id = ?1)
                  AND (?2 IS NULL OR l.depot_id = ?2)
                  AND (?3 IS NULL OR l.emplacement_id = ?3)
                  AND (?4 IS NULL OR LOWER(COALESCE(l.numero_lot, '')) LIKE ?4 OR LOWER(COALESCE(l.numero_serie, '')) LIKE ?4 OR LOWER(p.nom) LIKE ?4 OR LOWER(p.reference) LIKE ?4)
                  AND (?5 IS NULL OR l.statut = ?5)
                  AND (?6 IS NULL OR DATE(l.date_expiration) <= DATE(?6))
                ORDER BY l.date_expiration IS NULL, l.date_expiration ASC, l.id DESC
                ",
            )
            .map_err(|error| error.to_string())?;

        let rows = statement
            .query_map(
                params![
                    filter.produit_id,
                    filter.depot_id,
                    filter.emplacement_id,
                    search,
                    status,
                    filter.expiration_avant,
                ],
                |row| {
                    Ok(StockLot {
                        id: row.get(0)?,
                        uuid: row.get(1)?,
                        produit_id: row.get(2)?,
                        produit_reference: row.get(3)?,
                        produit_nom: row.get(4)?,
                        depot_id: row.get(5)?,
                        depot_nom: row.get(6)?,
                        emplacement_id: row.get(7)?,
                        emplacement_code: row.get(8)?,
                        emplacement_nom: row.get(9)?,
                        numero_lot: row.get(10)?,
                        numero_serie: row.get(11)?,
                        quantite: row.get(12)?,
                        date_expiration: row.get(13)?,
                        statut: row.get(14)?,
                        notes: row.get(15)?,
                        created_at: row.get(16)?,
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

    pub fn create(&self, data: &CreateStockLotRequest) -> Result<i32, String> {
        self.validate_common(
            data.produit_id,
            data.depot_id,
            data.emplacement_id,
            data.numero_lot.as_deref(),
            data.numero_serie.as_deref(),
            data.quantite,
        )?;

        self.conn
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
                    data.produit_id,
                    data.depot_id,
                    data.emplacement_id,
                    Self::clean_text(data.numero_lot.as_deref()),
                    Self::clean_text(data.numero_serie.as_deref()),
                    data.quantite,
                    Self::clean_text(data.date_expiration.as_deref()),
                    Self::normalize_status(data.statut.as_deref()),
                    Self::clean_text(data.notes.as_deref()),
                    now(),
                ],
            )
            .map_err(|error| error.to_string())?;

        Ok(self.conn.last_insert_rowid() as i32)
    }

    pub fn update(&self, data: &UpdateStockLotRequest) -> Result<(), String> {
        if data.id <= 0 {
            return Err("Lot/série invalide".to_string());
        }

        self.validate_common(
            data.produit_id,
            data.depot_id,
            data.emplacement_id,
            data.numero_lot.as_deref(),
            data.numero_serie.as_deref(),
            data.quantite,
        )?;

        self.conn
            .execute(
                "
                UPDATE stock_lots
                SET produit_id = ?1,
                    depot_id = ?2,
                    emplacement_id = ?3,
                    numero_lot = ?4,
                    numero_serie = ?5,
                    quantite = ?6,
                    date_expiration = ?7,
                    statut = ?8,
                    notes = ?9
                WHERE id = ?10 AND deleted_at IS NULL
                ",
                params![
                    data.produit_id,
                    data.depot_id,
                    data.emplacement_id,
                    Self::clean_text(data.numero_lot.as_deref()),
                    Self::clean_text(data.numero_serie.as_deref()),
                    data.quantite,
                    Self::clean_text(data.date_expiration.as_deref()),
                    Self::normalize_status(data.statut.as_deref()),
                    Self::clean_text(data.notes.as_deref()),
                    data.id,
                ],
            )
            .map_err(|error| error.to_string())?;

        Ok(())
    }

    pub fn delete(&self, id: i32) -> Result<(), String> {
        self.conn
            .execute(
                "UPDATE stock_lots SET deleted_at = ?1, statut = 'ARCHIVE' WHERE id = ?2 AND deleted_at IS NULL",
                params![now(), id],
            )
            .map_err(|error| error.to_string())?;
        Ok(())
    }
}
