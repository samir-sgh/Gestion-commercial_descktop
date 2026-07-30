use serde::Deserialize;
use tauri::State;

use crate::{app::state::AppPaths, db::connection::open_connection, models::ApiResponse};

#[derive(Debug, Deserialize, Default)]
pub struct RapportFilter {
    pub date_debut: Option<String>,
    pub date_fin: Option<String>,
}

fn date_filter_sql(filter: &RapportFilter, column: &str) -> String {
    match (&filter.date_debut, &filter.date_fin) {
        (Some(_), Some(_)) => format!(" AND {column} BETWEEN ?1 AND ?2"),
        _ => String::new(),
    }
}

#[tauri::command]
pub fn get_rapport_ventes(
    paths: State<'_, AppPaths>,
    params: Option<RapportFilter>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let filter = params.unwrap_or_default();

    let sql = format!(
        "
        SELECT
            strftime('%Y-%m', date_emission) AS mois,
            COUNT(*) AS nombre_factures,
            COALESCE(SUM(total_ht), 0) AS total_ht,
            COALESCE(SUM(solde_restant), 0) AS total_restant
        FROM factures
        WHERE deleted_at IS NULL
          AND etat != 'ANNULEE'
          AND date_emission IS NOT NULL
          {}
        GROUP BY mois
        ORDER BY mois DESC
        ",
        date_filter_sql(&filter, "date_emission")
    );

    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let mut data = Vec::new();

    if let (Some(date_debut), Some(date_fin)) = (&filter.date_debut, &filter.date_fin) {
        let rows = stmt
            .query_map([date_debut, date_fin], |row| {
                Ok(serde_json::json!({
                    "mois": row.get::<_, String>(0)?,
                    "nombre_factures": row.get::<_, i64>(1)?,
                    "total_ht": row.get::<_, f64>(2)?,
                    "total_restant": row.get::<_, f64>(3)?,
                }))
            })
            .map_err(|e| e.to_string())?;

        for row in rows {
            data.push(row.map_err(|e| e.to_string())?);
        }
    } else {
        let rows = stmt
            .query_map([], |row| {
                Ok(serde_json::json!({
                    "mois": row.get::<_, String>(0)?,
                    "nombre_factures": row.get::<_, i64>(1)?,
                    "total_ht": row.get::<_, f64>(2)?,
                    "total_restant": row.get::<_, f64>(3)?,
                }))
            })
            .map_err(|e| e.to_string())?;

        for row in rows {
            data.push(row.map_err(|e| e.to_string())?);
        }
    }

    Ok(ApiResponse {
        success: true,
        data,
    })
}

#[tauri::command]
pub fn get_rapport_achats(
    paths: State<'_, AppPaths>,
    params: Option<RapportFilter>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let filter = params.unwrap_or_default();

    let sql = format!(
        "
        SELECT
            strftime('%Y-%m', date_emission) AS mois,
            COUNT(*) AS nombre_commandes,
            COALESCE(SUM(total_ht), 0) AS total_ht,
            COALESCE(SUM(total_ttc), 0) AS total_ttc
        FROM bons_commande
        WHERE deleted_at IS NULL
          AND statut != 'ANNULE'
          AND date_emission IS NOT NULL
          {}
        GROUP BY mois
        ORDER BY mois DESC
        ",
        date_filter_sql(&filter, "date_emission")
    );

    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let mut data = Vec::new();

    if let (Some(date_debut), Some(date_fin)) = (&filter.date_debut, &filter.date_fin) {
        let rows = stmt
            .query_map([date_debut, date_fin], |row| {
                Ok(serde_json::json!({
                    "mois": row.get::<_, String>(0)?,
                    "nombre_commandes": row.get::<_, i64>(1)?,
                    "total_ht": row.get::<_, f64>(2)?,
                    "total_ttc": row.get::<_, f64>(3)?,
                }))
            })
            .map_err(|e| e.to_string())?;

        for row in rows {
            data.push(row.map_err(|e| e.to_string())?);
        }
    } else {
        let rows = stmt
            .query_map([], |row| {
                Ok(serde_json::json!({
                    "mois": row.get::<_, String>(0)?,
                    "nombre_commandes": row.get::<_, i64>(1)?,
                    "total_ht": row.get::<_, f64>(2)?,
                    "total_ttc": row.get::<_, f64>(3)?,
                }))
            })
            .map_err(|e| e.to_string())?;

        for row in rows {
            data.push(row.map_err(|e| e.to_string())?);
        }
    }

    Ok(ApiResponse {
        success: true,
        data,
    })
}
