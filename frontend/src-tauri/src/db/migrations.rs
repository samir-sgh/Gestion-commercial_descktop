use rusqlite::{Connection, Result};

use super::schema::create_schema;
use super::seed::seed_database;

pub fn run_migrations(conn: &Connection) -> Result<()> {
    create_schema(conn)?;
    seed_database(conn)?;
    Ok(())
}
