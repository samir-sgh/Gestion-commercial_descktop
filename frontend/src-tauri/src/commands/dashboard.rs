#![allow(dead_code)]

use tauri::State;

use crate::{app::state::AppPaths, db::connection::open_connection, models::ApiResponse};

fn period_condition(period: &str, column: &str) -> String {
    match period {
        "jour" => format!("DATE({column}) = DATE('now', 'localtime')"),
        "semaine" => format!("DATE({column}) >= DATE('now', 'localtime', '-6 days')"),
        _ => format!("strftime('%Y-%m', {column}) = strftime('%Y-%m', 'now', 'localtime')"),
    }
}

fn collect_json_rows<T>(rows: rusqlite::MappedRows<'_, T>) -> Result<Vec<serde_json::Value>, String>
where
    T: FnMut(&rusqlite::Row<'_>) -> rusqlite::Result<serde_json::Value>,
{
    let mut data = Vec::new();
    for row in rows {
        data.push(row.map_err(|e| e.to_string())?);
    }
    Ok(data)
}

#[tauri::command]
pub fn get_dashboard_kpis(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;

    let ca_mensuel: f64 = conn
        .query_row(
            "SELECT COALESCE(SUM(total_ht), 0) FROM factures
             WHERE etat != 'ANNULEE'
               AND strftime('%Y-%m', date_emission) = strftime('%Y-%m', 'now', 'localtime')
               AND deleted_at IS NULL",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0.0);

    let factures_impayees_montant: f64 = conn
        .query_row(
            "SELECT COALESCE(SUM(solde_restant), 0) FROM factures
             WHERE solde_restant > 0
               AND etat != 'ANNULEE'
               AND deleted_at IS NULL",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0.0);

    let factures_impayees_count: i32 = conn
        .query_row(
            "SELECT COUNT(*) FROM factures
             WHERE solde_restant > 0
               AND etat != 'ANNULEE'
               AND deleted_at IS NULL",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let achats_mensuels: f64 = conn
        .query_row(
            "SELECT COALESCE(SUM(total_ht), 0) FROM bons_commande
             WHERE statut != 'ANNULE'
               AND strftime('%Y-%m', date_emission) = strftime('%Y-%m', 'now', 'localtime')
               AND deleted_at IS NULL",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0.0);

    let clients_actifs: i32 = conn
        .query_row(
            "SELECT COUNT(*) FROM clients
             WHERE actif = 1 AND deleted_at IS NULL",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "ca_mensuel": ca_mensuel,
            "factures_impayees_montant": factures_impayees_montant,
            "factures_impayees_count": factures_impayees_count,
            "achats_mensuels": achats_mensuels,
            "clients_actifs": clients_actifs
        }),
    })
}

#[tauri::command]
pub fn get_dashboard_chart_ca(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT strftime('%Y-%m', date_emission) AS mois, COALESCE(SUM(total_ht), 0) AS total_ht
             FROM factures
             WHERE etat != 'ANNULEE'
               AND deleted_at IS NULL
               AND date_emission IS NOT NULL
             GROUP BY mois
             ORDER BY mois DESC
             LIMIT 12",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(serde_json::json!({
                "mois": row.get::<_, String>(0)?,
                "total_ht": row.get::<_, f64>(1)?
            }))
        })
        .map_err(|e| e.to_string())?;

    let mut data = Vec::new();
    for row in rows {
        data.push(row.map_err(|e| e.to_string())?);
    }

    data.reverse();

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!(data),
    })
}

#[tauri::command]
pub fn get_dashboard_recent_activity(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT 'FACTURE' AS type, COALESCE(numero, 'Sans numéro') AS ref_str, date_emission AS date,
                    COALESCE(total_ttc, 0) AS montant, COALESCE(etat, 'BROUILLON') AS statut, numero
             FROM factures
             WHERE deleted_at IS NULL
             UNION ALL
              SELECT 'BON_COMMANDE' AS type, COALESCE(numero, 'Sans numéro') AS ref_str, date_emission AS date,
                     COALESCE(total_ttc, 0) AS montant, COALESCE(statut, 'EN_ATTENTE') AS statut, numero
             FROM bons_commande
             WHERE deleted_at IS NULL
             ORDER BY date DESC
             LIMIT 10",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            let doc_type: String = row.get(0)?;
            let ref_str: String = row.get(1)?;
            let date: Option<String> = row.get(2)?;
            let montant: f64 = row.get(3)?;
            let statut: String = row.get(4)?;

            let titre = match doc_type.as_str() {
                "FACTURE" => format!("Facture {}", ref_str),
                "BON_COMMANDE" => format!("BC {}", ref_str),
                _ => ref_str.clone(),
            };

            Ok(serde_json::json!({
                "type": doc_type,
                "titre": titre,
                "refStr": ref_str,
                "date": date,
                "montant": montant,
                "statut": statut
            }))
        })
        .map_err(|e| e.to_string())?;

    let mut data = Vec::new();
    for row in rows {
        data.push(row.map_err(|e| e.to_string())?);
    }

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!(data),
    })
}

#[tauri::command]
pub fn get_dashboard_today(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;

    let today_sales: f64 = conn
        .query_row(
            "SELECT COALESCE(SUM(total_ttc), 0)
             FROM factures
             WHERE etat != 'ANNULEE'
               AND deleted_at IS NULL
               AND DATE(date_emission) = DATE('now', 'localtime')",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0.0);

    let ticket_count: i64 = conn
        .query_row(
            "SELECT COUNT(*)
             FROM factures
             WHERE etat != 'ANNULEE'
               AND deleted_at IS NULL
               AND DATE(date_emission) = DATE('now', 'localtime')",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let average_ticket = if ticket_count > 0 {
        today_sales / ticket_count as f64
    } else {
        0.0
    };

    let unpaid_count: i64 = conn
        .query_row(
            "SELECT COUNT(*)
             FROM factures
             WHERE solde_restant > 0
               AND etat != 'ANNULEE'
               AND deleted_at IS NULL",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let unpaid_amount: f64 = conn
        .query_row(
            "SELECT COALESCE(SUM(solde_restant), 0)
             FROM factures
             WHERE solde_restant > 0
               AND etat != 'ANNULEE'
               AND deleted_at IS NULL",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0.0);

    let mut stmt = conn
        .prepare(
            "SELECT COALESCE(p.nom, fl.description) AS produit_nom,
                    COALESCE(SUM(fl.quantite), 0) AS quantite,
                    COALESCE(SUM(fl.total_ht), 0) AS total_ht
             FROM facture_lignes fl
             INNER JOIN factures f ON f.id = fl.facture_id
             LEFT JOIN produits p ON p.id = fl.produit_id
             WHERE f.etat != 'ANNULEE'
               AND f.deleted_at IS NULL
               AND DATE(f.date_emission) = DATE('now', 'localtime')
             GROUP BY COALESCE(p.nom, fl.description)
             ORDER BY quantite DESC, total_ht DESC
             LIMIT 5",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(serde_json::json!({
                "produit_nom": row.get::<_, String>(0)?,
                "quantite": row.get::<_, f64>(1)?,
                "total_ht": row.get::<_, f64>(2)?,
            }))
        })
        .map_err(|e| e.to_string())?;

    let mut best_selling_products = Vec::new();
    for row in rows {
        best_selling_products.push(row.map_err(|e| e.to_string())?);
    }

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "today_sales": today_sales,
            "ticket_count": ticket_count,
            "average_ticket": average_ticket,
            "best_selling_products": best_selling_products,
            "unpaid_invoices": {
                "count": unpaid_count,
                "amount": unpaid_amount
            }
        }),
    })
}

#[tauri::command]
pub fn get_dashboard_advanced(
    paths: State<'_, AppPaths>,
    period: Option<String>,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let period = period.unwrap_or_else(|| "mois".to_string()).to_lowercase();
    let ventes_condition = period_condition(&period, "f.date_emission");
    let achats_condition = period_condition(&period, "bc.date_emission");

    let kpi_sql = format!(
        "
        SELECT
            COALESCE(SUM(f.total_ht), 0),
            COALESCE(SUM(f.total_ttc), 0),
            COUNT(*),
            COALESCE(SUM(f.solde_restant), 0)
        FROM factures f
        WHERE f.deleted_at IS NULL
          AND f.etat != 'ANNULEE'
          AND {ventes_condition}
        "
    );
    let ventes: (f64, f64, i64, f64) = conn
        .query_row(&kpi_sql, [], |row| {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
        })
        .unwrap_or((0.0, 0.0, 0, 0.0));

    let achats_sql = format!(
        "
        SELECT COALESCE(SUM(bc.total_ht), 0), COALESCE(SUM(bc.total_ttc), 0), COUNT(*)
        FROM bons_commande bc
        WHERE bc.deleted_at IS NULL
          AND bc.statut != 'ANNULE'
          AND {achats_condition}
        "
    );
    let achats: (f64, f64, i64) = conn
        .query_row(&achats_sql, [], |row| {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?))
        })
        .unwrap_or((0.0, 0.0, 0));

    let marge_sql = format!(
        "
        SELECT COALESCE(SUM(fl.total_ht - (COALESCE(p.prix_achat, 0) * fl.quantite)), 0)
        FROM facture_lignes fl
        INNER JOIN factures f ON f.id = fl.facture_id
        LEFT JOIN produits p ON p.id = fl.produit_id
        WHERE f.deleted_at IS NULL
          AND f.etat != 'ANNULEE'
          AND {ventes_condition}
        "
    );
    let marge: f64 = conn
        .query_row(&marge_sql, [], |row| row.get(0))
        .unwrap_or(0.0);

    let chart_ventes_condition = match period.as_str() {
        "jour" => "DATE(f.date_emission) >= DATE('now', 'localtime', '-6 days')",
        "semaine" => "DATE(f.date_emission) >= DATE('now', 'localtime', '-7 weeks')",
        _ => "DATE(f.date_emission) >= DATE('now', 'localtime', '-11 months')",
    };
    let chart_achats_condition = match period.as_str() {
        "jour" => "DATE(bc.date_emission) >= DATE('now', 'localtime', '-6 days')",
        "semaine" => "DATE(bc.date_emission) >= DATE('now', 'localtime', '-7 weeks')",
        _ => "DATE(bc.date_emission) >= DATE('now', 'localtime', '-11 months')",
    };
    let chart_group = if period == "mois" {
        "%Y-%m"
    } else {
        "%Y-%m-%d"
    };
    let chart_sql = format!(
        "
        SELECT periode, SUM(ventes_ht), SUM(achats_ht)
        FROM (
            SELECT strftime('{chart_group}', f.date_emission) AS periode, COALESCE(SUM(f.total_ht), 0) AS ventes_ht, 0 AS achats_ht
            FROM factures f
            WHERE f.deleted_at IS NULL AND f.etat != 'ANNULEE' AND {chart_ventes_condition}
            GROUP BY periode
            UNION ALL
            SELECT strftime('{chart_group}', bc.date_emission) AS periode, 0 AS ventes_ht, COALESCE(SUM(bc.total_ht), 0) AS achats_ht
            FROM bons_commande bc
            WHERE bc.deleted_at IS NULL AND bc.statut != 'ANNULE' AND {chart_achats_condition}
            GROUP BY periode
        )
        GROUP BY periode
        ORDER BY periode ASC
        LIMIT 24
        "
    );
    let mut stmt = conn.prepare(&chart_sql).map_err(|e| e.to_string())?;
    let chart_rows = stmt
        .query_map([], |row| {
            Ok(serde_json::json!({
                "periode": row.get::<_, String>(0)?,
                "ventes_ht": row.get::<_, f64>(1)?,
                "achats_ht": row.get::<_, f64>(2)?,
            }))
        })
        .map_err(|e| e.to_string())?;
    let chart = collect_json_rows(chart_rows)?;

    let top_sql = format!(
        "
        SELECT COALESCE(p.nom, fl.description), COALESCE(p.reference, ''),
               COALESCE(SUM(fl.quantite), 0), COALESCE(SUM(fl.total_ht), 0),
               COALESCE(SUM(fl.total_ht - (COALESCE(p.prix_achat, 0) * fl.quantite)), 0)
        FROM facture_lignes fl
        INNER JOIN factures f ON f.id = fl.facture_id
        LEFT JOIN produits p ON p.id = fl.produit_id
        WHERE f.deleted_at IS NULL AND f.etat != 'ANNULEE' AND {ventes_condition}
        GROUP BY COALESCE(p.nom, fl.description), COALESCE(p.reference, '')
        ORDER BY SUM(fl.total_ht) DESC
        LIMIT 10
        "
    );
    let mut stmt = conn.prepare(&top_sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(serde_json::json!({
                "produit_nom": row.get::<_, String>(0)?,
                "reference": row.get::<_, String>(1)?,
                "quantite": row.get::<_, f64>(2)?,
                "total_ht": row.get::<_, f64>(3)?,
                "marge": row.get::<_, f64>(4)?,
            }))
        })
        .map_err(|e| e.to_string())?;
    let top_products = collect_json_rows(rows)?;

    let mut stmt = conn.prepare(
        "
        SELECT p.id, p.reference, p.nom, p.quantite, p.prix_achat,
               MAX(sm.created_at) AS dernier_mouvement
        FROM produits p
        LEFT JOIN stock_mouvements sm ON sm.produit_id = p.id
        WHERE p.deleted_at IS NULL AND p.actif = 1 AND p.quantite > 0
        GROUP BY p.id
        HAVING dernier_mouvement IS NULL OR DATE(dernier_mouvement) < DATE('now', 'localtime', '-90 days')
        ORDER BY p.quantite * p.prix_achat DESC
        LIMIT 10
        "
    ).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            let quantite = row.get::<_, f64>(3)?;
            let prix_achat = row.get::<_, f64>(4)?;
            Ok(serde_json::json!({
                "id": row.get::<_, i32>(0)?,
                "reference": row.get::<_, String>(1)?,
                "nom": row.get::<_, String>(2)?,
                "quantite": quantite,
                "valeur_stock": quantite * prix_achat,
                "dernier_mouvement": row.get::<_, Option<String>>(5)?,
            }))
        })
        .map_err(|e| e.to_string())?;
    let dormant_stock = collect_json_rows(rows)?;

    let mut stmt = conn
        .prepare(
            "
        SELECT f.id, f.numero, f.date_echeance, f.solde_restant, c.nom, c.prenom
        FROM factures f
        INNER JOIN clients c ON c.id = f.client_id
        WHERE f.deleted_at IS NULL AND f.etat != 'ANNULEE' AND f.solde_restant > 0
        ORDER BY f.date_echeance ASC, f.solde_restant DESC
        LIMIT 10
        ",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            let nom = row.get::<_, Option<String>>(4)?.unwrap_or_default();
            let prenom = row.get::<_, Option<String>>(5)?.unwrap_or_default();
            Ok(serde_json::json!({
                "id": row.get::<_, i32>(0)?,
                "numero": row.get::<_, String>(1)?,
                "date_echeance": row.get::<_, Option<String>>(2)?,
                "solde_restant": row.get::<_, f64>(3)?,
                "client_nom": format!("{} {}", nom, prenom).trim().to_string(),
            }))
        })
        .map_err(|e| e.to_string())?;
    let unpaid = collect_json_rows(rows)?;

    let mut stmt = conn
        .prepare(
            "
        SELECT COALESCE(u.nom || ' ' || u.prenom, 'Système'), al.module, al.field_name,
               al.created_at, al.new_value
        FROM audit_logs al
        LEFT JOIN users u ON u.id = al.user_id
        ORDER BY al.created_at DESC, al.id DESC
        LIMIT 20
        ",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(serde_json::json!({
                "user_nom": row.get::<_, String>(0)?,
                "module": row.get::<_, String>(1)?,
                "action": row.get::<_, Option<String>>(2)?,
                "created_at": row.get::<_, Option<String>>(3)?,
                "details": row.get::<_, Option<String>>(4)?,
            }))
        })
        .map_err(|e| e.to_string())?;
    let user_activity = collect_json_rows(rows)?;

    Ok(ApiResponse {
        success: true,
        data: serde_json::json!({
            "period": period,
            "kpis": {
                "ventes_ht": ventes.0,
                "ventes_ttc": ventes.1,
                "nb_factures": ventes.2,
                "impayes": ventes.3,
                "achats_ht": achats.0,
                "achats_ttc": achats.1,
                "nb_achats": achats.2,
                "marge": marge,
                "taux_marge": if ventes.0 > 0.0 { (marge / ventes.0) * 100.0 } else { 0.0 }
            },
            "chart": chart,
            "top_products": top_products,
            "dormant_stock": dormant_stock,
            "unpaid": unpaid,
            "user_activity": user_activity
        }),
    })
}
