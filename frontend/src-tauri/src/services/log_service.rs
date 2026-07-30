#![allow(dead_code)]

use rusqlite::{params, Connection};

use crate::utils::{generate_uuid, now};

pub struct LogService;

impl LogService {
    pub fn write(
        conn: &Connection,
        user_id: Option<i32>,
        module: &str,
        action: &str,
        entity_id: Option<i32>,
        entity_name: Option<&str>,
        status: &str,
        message: Option<&str>,
    ) -> Result<(), String> {
        conn.execute(
            "
            INSERT INTO logs (
                uuid,
                user_id,
                module,
                action,
                entity_id,
                entity_name,
                status,
                message,
                created_at
            )
            VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
            ",
            params![
                generate_uuid(),
                user_id,
                module,
                action,
                entity_id,
                entity_name,
                status,
                message,
                now()
            ],
        )
        .map_err(|e| e.to_string())?;

        Ok(())
    }

    pub fn audit(
        conn: &Connection,
        user_id: Option<i32>,
        module: &str,
        action: &str,
        entity_id: Option<i32>,
        message: Option<&str>,
    ) -> Result<(), String> {
        Self::write(
            conn, user_id, module, action, entity_id, None, "SUCCESS", message,
        )?;

        conn.execute(
            "
            INSERT INTO audit_logs (
                uuid,
                user_id,
                module,
                entity_id,
                field_name,
                old_value,
                new_value,
                created_at
            )
            VALUES (?1, ?2, ?3, ?4, ?5, NULL, ?6, ?7)
            ",
            params![
                generate_uuid(),
                user_id,
                module,
                entity_id,
                action,
                message,
                now()
            ],
        )
        .map_err(|e| e.to_string())?;

        Ok(())
    }
}
