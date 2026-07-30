#![allow(dead_code)]

use rusqlite::{Connection, OptionalExtension};

pub struct ReferenceService;

impl ReferenceService {
    pub fn generate(
        conn: &Connection,
        table_name: &str,
        column_name: &str,
        prefix: &str,
    ) -> Result<String, String> {
        let sql = format!(
            "SELECT {} FROM {} WHERE {} LIKE ?1 ORDER BY id DESC LIMIT 1",
            column_name, table_name, column_name
        );

        let last: Option<String> = conn
            .query_row(&sql, [format!("{}-%", prefix)], |row| row.get(0))
            .optional()
            .map_err(|e| e.to_string())?;

        let next_number = match last {
            Some(value) => {
                value
                    .split('-')
                    .last()
                    .unwrap_or("0")
                    .parse::<i32>()
                    .unwrap_or(0)
                    + 1
            }
            None => 1,
        };

        Ok(format!("{}-{:06}", prefix, next_number))
    }
}
