use serde::Deserialize;
use tauri::State;

use crate::{app::state::AppPaths, db::connection::open_connection, models::ApiResponse};

#[derive(Debug, Deserialize, Default)]
pub struct FinanceFilter {
    pub date_debut: Option<String>,
    pub date_fin: Option<String>,
}

fn date_between_clause(column: &str, start_index: i32) -> String {
    format!(
        " AND DATE({column}) >= DATE(?{start_index}) AND DATE({column}) <= DATE(?{})",
        start_index + 1
    )
}

#[tauri::command]
pub fn get_finance_dashboard(
    paths: State<'_, AppPaths>,
    params: Option<FinanceFilter>,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let filter = params.unwrap_or_default();
    let has_dates = filter.date_debut.is_some() && filter.date_fin.is_some();

    let (date_debut, date_fin) = (
        filter
            .date_debut
            .unwrap_or_else(|| "1900-01-01".to_string()),
        filter.date_fin.unwrap_or_else(|| "2999-12-31".to_string()),
    );

    let ventes_where = if has_dates {
        date_between_clause("f.date_emission", 1)
    } else {
        String::new()
    };
    let achats_where = if has_dates {
        date_between_clause("bc.date_emission", 1)
    } else {
        String::new()
    };
    let paiements_where = if has_dates {
        date_between_clause("p.date", 1)
    } else {
        String::new()
    };

    let ventes_sql = format!(
        "
        SELECT
            COALESCE(SUM(f.total_ht), 0),
            COALESCE(SUM(f.total_tva), 0),
            COALESCE(SUM(f.total_ttc), 0),
            COALESCE(SUM(f.montant_paye), 0),
            COALESCE(SUM(f.solde_restant), 0),
            COUNT(*)
        FROM factures f
        WHERE f.deleted_at IS NULL
          AND f.etat != 'ANNULEE'
          {ventes_where}
        "
    );
    let ventes: (f64, f64, f64, f64, f64, i64) = if has_dates {
        conn.query_row(&ventes_sql, [&date_debut, &date_fin], |row| {
            Ok((
                row.get(0)?,
                row.get(1)?,
                row.get(2)?,
                row.get(3)?,
                row.get(4)?,
                row.get(5)?,
            ))
        })
    } else {
        conn.query_row(&ventes_sql, [], |row| {
            Ok((
                row.get(0)?,
                row.get(1)?,
                row.get(2)?,
                row.get(3)?,
                row.get(4)?,
                row.get(5)?,
            ))
        })
    }
    .map_err(|e| e.to_string())?;

    let achats_sql = format!(
        "
        SELECT
            COALESCE(SUM(bc.total_ht), 0),
            COALESCE(SUM(bc.total_tva), 0),
            COALESCE(SUM(bc.total_ttc), 0),
            COUNT(*)
        FROM bons_commande bc
        WHERE bc.deleted_at IS NULL
          AND bc.statut != 'ANNULE'
          {achats_where}
        "
    );
    let achats: (f64, f64, f64, i64) = if has_dates {
        conn.query_row(&achats_sql, [&date_debut, &date_fin], |row| {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
        })
    } else {
        conn.query_row(&achats_sql, [], |row| {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
        })
    }
    .map_err(|e| e.to_string())?;

    let treasury_sql = format!(
        "
        SELECT COALESCE(SUM(p.montant), 0)
        FROM paiements p
        INNER JOIN factures f ON f.id = p.facture_id
        WHERE f.deleted_at IS NULL
          {paiements_where}
        "
    );
    let tresorerie_entrees: f64 = if has_dates {
        conn.query_row(&treasury_sql, [&date_debut, &date_fin], |row| row.get(0))
    } else {
        conn.query_row(&treasury_sql, [], |row| row.get(0))
    }
    .map_err(|e| e.to_string())?;

    let journal_ventes_sql = format!(
        "
        SELECT f.id, f.numero, f.date_emission, c.nom, c.prenom, f.total_ht, f.total_tva, f.total_ttc, f.montant_paye, f.solde_restant, f.etat
        FROM factures f
        LEFT JOIN clients c ON c.id = f.client_id
        WHERE f.deleted_at IS NULL
          AND f.etat != 'ANNULEE'
          {ventes_where}
        ORDER BY f.date_emission DESC, f.id DESC
        LIMIT 100
        "
    );
    let mut journal_ventes = Vec::new();
    {
        let mut stmt = conn
            .prepare(&journal_ventes_sql)
            .map_err(|e| e.to_string())?;
        if has_dates {
            let rows = stmt
                .query_map([&date_debut, &date_fin], |row| {
                    let nom = row.get::<_, Option<String>>(3)?.unwrap_or_default();
                    let prenom = row.get::<_, Option<String>>(4)?.unwrap_or_default();
                    let tiers = format!("{} {}", nom, prenom).trim().to_string();
                    Ok(serde_json::json!({
                        "id": row.get::<_, i32>(0)?,
                        "numero": row.get::<_, String>(1)?,
                        "date": row.get::<_, Option<String>>(2)?,
                        "tiers": tiers,
                        "total_ht": row.get::<_, f64>(5)?,
                        "tva": row.get::<_, f64>(6)?,
                        "total_ttc": row.get::<_, f64>(7)?,
                        "montant_paye": row.get::<_, f64>(8)?,
                        "solde_restant": row.get::<_, f64>(9)?,
                        "statut": row.get::<_, String>(10)?,
                    }))
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                journal_ventes.push(row.map_err(|e| e.to_string())?);
            }
        } else {
            let rows = stmt
                .query_map([], |row| {
                    let nom = row.get::<_, Option<String>>(3)?.unwrap_or_default();
                    let prenom = row.get::<_, Option<String>>(4)?.unwrap_or_default();
                    let tiers = format!("{} {}", nom, prenom).trim().to_string();
                    Ok(serde_json::json!({
                        "id": row.get::<_, i32>(0)?,
                        "numero": row.get::<_, String>(1)?,
                        "date": row.get::<_, Option<String>>(2)?,
                        "tiers": tiers,
                        "total_ht": row.get::<_, f64>(5)?,
                        "tva": row.get::<_, f64>(6)?,
                        "total_ttc": row.get::<_, f64>(7)?,
                        "montant_paye": row.get::<_, f64>(8)?,
                        "solde_restant": row.get::<_, f64>(9)?,
                        "statut": row.get::<_, String>(10)?,
                    }))
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                journal_ventes.push(row.map_err(|e| e.to_string())?);
            }
        }
    }

    let journal_achats_sql = format!(
        "
        SELECT bc.id, bc.numero, bc.date_emission, f.nom, bc.total_ht, bc.total_tva, bc.total_ttc, bc.statut
        FROM bons_commande bc
        LEFT JOIN fournisseurs f ON f.id = bc.fournisseur_id
        WHERE bc.deleted_at IS NULL
          AND bc.statut != 'ANNULE'
          {achats_where}
        ORDER BY bc.date_emission DESC, bc.id DESC
        LIMIT 100
        "
    );
    let mut journal_achats = Vec::new();
    {
        let mut stmt = conn
            .prepare(&journal_achats_sql)
            .map_err(|e| e.to_string())?;
        if has_dates {
            let rows = stmt
                .query_map([&date_debut, &date_fin], |row| {
                    Ok(serde_json::json!({
                        "id": row.get::<_, i32>(0)?,
                        "numero": row.get::<_, String>(1)?,
                        "date": row.get::<_, Option<String>>(2)?,
                        "tiers": row.get::<_, Option<String>>(3)?,
                        "total_ht": row.get::<_, f64>(4)?,
                        "tva": row.get::<_, f64>(5)?,
                        "total_ttc": row.get::<_, f64>(6)?,
                        "statut": row.get::<_, String>(7)?,
                    }))
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                journal_achats.push(row.map_err(|e| e.to_string())?);
            }
        } else {
            let rows = stmt
                .query_map([], |row| {
                    Ok(serde_json::json!({
                        "id": row.get::<_, i32>(0)?,
                        "numero": row.get::<_, String>(1)?,
                        "date": row.get::<_, Option<String>>(2)?,
                        "tiers": row.get::<_, Option<String>>(3)?,
                        "total_ht": row.get::<_, f64>(4)?,
                        "tva": row.get::<_, f64>(5)?,
                        "total_ttc": row.get::<_, f64>(6)?,
                        "statut": row.get::<_, String>(7)?,
                    }))
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                journal_achats.push(row.map_err(|e| e.to_string())?);
            }
        }
    }

    let tva_collectee = ventes.1;
    let tva_deductible = achats.1;

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "kpis": {
                "ventes_ht": ventes.0,
                "ventes_tva": ventes.1,
                "ventes_ttc": ventes.2,
                "encaissements": ventes.3,
                "impayes": ventes.4,
                "nb_factures": ventes.5,
                "achats_ht": achats.0,
                "achats_tva": achats.1,
                "achats_ttc": achats.2,
                "nb_commandes": achats.3,
                "tva_collectee": tva_collectee,
                "tva_deductible": tva_deductible,
                "tva_a_payer": tva_collectee - tva_deductible,
                "tresorerie_entrees": tresorerie_entrees,
                "tresorerie_solde": tresorerie_entrees - achats.2
            },
            "journal_ventes": journal_ventes,
            "journal_achats": journal_achats
        }),
    })
}
