use rusqlite::{params, OptionalExtension};
use serde::Deserialize;
use tauri::State;

use crate::{
    app::state::AppPaths,
    db::connection::open_connection,
    models::ApiResponse,
    utils::{generate_uuid, now},
};

#[derive(Debug, Deserialize)]
pub struct OpenCaisseSessionRequest {
    pub user_id: i32,
    pub montant_ouverture: f64,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CloseCaisseSessionRequest {
    pub session_id: i32,
    pub montant_fermeture: f64,
    pub notes: Option<String>,
}

fn get_session_payload(
    conn: &rusqlite::Connection,
    session_id: i32,
) -> Result<serde_json::Value, String> {
    let session = conn
        .query_row(
            "SELECT id, uuid, user_id, opened_at, closed_at, montant_ouverture,
                    montant_fermeture, ecart, notes, statut
             FROM caisse_sessions WHERE id = ?1",
            params![session_id],
            |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i32>(0)?,
                    "uuid": row.get::<_, String>(1)?,
                    "user_id": row.get::<_, i32>(2)?,
                    "opened_at": row.get::<_, String>(3)?,
                    "closed_at": row.get::<_, Option<String>>(4)?,
                    "montant_ouverture": row.get::<_, f64>(5)?,
                    "montant_fermeture": row.get::<_, Option<f64>>(6)?,
                    "ecart": row.get::<_, Option<f64>>(7)?,
                    "notes": row.get::<_, Option<String>>(8)?,
                    "statut": row.get::<_, String>(9)?,
                }))
            },
        )
        .optional()
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Session de caisse introuvable".to_string())?;

    let total_especes = get_total_by_mode(conn, session_id, "ESPECES")?;
    let total_cb = get_total_by_mode(conn, session_id, "CB")?;
    let total_cheque = get_total_by_mode(conn, session_id, "CHEQUE")?;
    let total_virement = get_total_by_mode(conn, session_id, "VIREMENT")?;
    let total_ventes = total_especes + total_cb + total_cheque + total_virement;
    let montant_ouverture = session["montant_ouverture"].as_f64().unwrap_or(0.0);

    let ticket_count: i64 = conn
        .query_row(
            "SELECT COUNT(DISTINCT facture_id) FROM paiements WHERE caisse_session_id = ?1",
            params![session_id],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT f.id, f.numero, f.date_emission, f.total_ttc, p.mode, p.montant,
                    COALESCE(c.nom || ' ' || c.prenom, c.nom, 'Client comptoir') AS client_nom
             FROM paiements p
             INNER JOIN factures f ON f.id = p.facture_id
             LEFT JOIN clients c ON c.id = f.client_id
             WHERE p.caisse_session_id = ?1
             ORDER BY p.date DESC, p.id DESC",
        )
        .map_err(|e| e.to_string())?;
    let ticket_rows = stmt
        .query_map(params![session_id], |row| {
            Ok(serde_json::json!({
                "facture_id": row.get::<_, i32>(0)?,
                "numero": row.get::<_, String>(1)?,
                "date": row.get::<_, Option<String>>(2)?,
                "total_ttc": row.get::<_, f64>(3)?,
                "mode": row.get::<_, String>(4)?,
                "montant": row.get::<_, f64>(5)?,
                "client_nom": row.get::<_, String>(6)?,
            }))
        })
        .map_err(|e| e.to_string())?;
    let mut tickets = Vec::new();
    for row in ticket_rows {
        tickets.push(row.map_err(|e| e.to_string())?);
    }

    Ok(serde_json::json!({
        "session": session,
        "totaux": {
            "total_ventes": total_ventes,
            "especes": total_especes,
            "cb": total_cb,
            "cheque": total_cheque,
            "virement": total_virement,
            "cash_attendu": montant_ouverture + total_especes
        },
        "ticket_count": ticket_count,
        "tickets": tickets
    }))
}

fn get_total_by_mode(
    conn: &rusqlite::Connection,
    session_id: i32,
    mode: &str,
) -> Result<f64, String> {
    conn.query_row(
        "SELECT COALESCE(SUM(montant), 0) FROM paiements WHERE caisse_session_id = ?1 AND mode = ?2",
        params![session_id, mode],
        |row| row.get(0),
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_current_caisse_session(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Option<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let session_id = conn
        .query_row(
            "SELECT id FROM caisse_sessions WHERE statut = 'OUVERTE' ORDER BY id DESC LIMIT 1",
            [],
            |row| row.get::<_, i32>(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;

    let data = match session_id {
        Some(id) => Some(get_session_payload(&conn, id)?),
        None => None,
    };

    Ok(ApiResponse {
        success: true,
        data,
    })
}

#[tauri::command]
pub fn open_caisse_session(
    paths: State<'_, AppPaths>,
    data: OpenCaisseSessionRequest,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let existing: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM caisse_sessions WHERE statut = 'OUVERTE'",
            [],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    if existing > 0 {
        return Err("Une session de caisse est déjà ouverte".to_string());
    }

    conn.execute(
        "INSERT INTO caisse_sessions (uuid, user_id, opened_at, montant_ouverture, notes, statut)
         VALUES (?1, ?2, ?3, ?4, ?5, 'OUVERTE')",
        params![
            generate_uuid(),
            data.user_id,
            now(),
            data.montant_ouverture.max(0.0),
            data.notes.as_deref(),
        ],
    )
    .map_err(|e| e.to_string())?;

    let session_id = conn.last_insert_rowid() as i32;
    Ok(ApiResponse {
        success: true,
        data: get_session_payload(&conn, session_id)?,
    })
}

#[tauri::command]
pub fn close_caisse_session(
    paths: State<'_, AppPaths>,
    data: CloseCaisseSessionRequest,
) -> Result<ApiResponse<serde_json::Value>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let payload = get_session_payload(&conn, data.session_id)?;
    let cash_attendu = payload["totaux"]["cash_attendu"].as_f64().unwrap_or(0.0);
    let ecart = data.montant_fermeture - cash_attendu;

    let affected = conn
        .execute(
            "UPDATE caisse_sessions
             SET closed_at = ?1, montant_fermeture = ?2, ecart = ?3, notes = ?4, statut = 'FERMEE'
             WHERE id = ?5 AND statut = 'OUVERTE'",
            params![
                now(),
                data.montant_fermeture.max(0.0),
                ecart,
                data.notes.as_deref(),
                data.session_id
            ],
        )
        .map_err(|e| e.to_string())?;

    if affected == 0 {
        return Err("Session de caisse déjà fermée ou introuvable".to_string());
    }

    Ok(ApiResponse {
        success: true,
        data: get_session_payload(&conn, data.session_id)?,
    })
}

#[tauri::command]
pub fn get_caisse_sessions(
    paths: State<'_, AppPaths>,
) -> Result<ApiResponse<Vec<serde_json::Value>>, String> {
    let conn = open_connection(&paths.db_path).map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id FROM caisse_sessions ORDER BY id DESC LIMIT 30")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| row.get::<_, i32>(0))
        .map_err(|e| e.to_string())?;
    let mut sessions = Vec::new();

    for row in rows {
        sessions.push(get_session_payload(&conn, row.map_err(|e| e.to_string())?)?);
    }

    Ok(ApiResponse {
        success: true,
        data: sessions,
    })
}
