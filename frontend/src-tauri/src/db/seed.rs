use rusqlite::{params, Connection, Result};

use crate::utils::{generate_uuid, now};

pub fn seed_database(conn: &Connection) -> Result<()> {
    seed_schema_version(conn)?;
    seed_admin(conn)?;
    seed_categories(conn)?;
    seed_unites(conn)?;
    seed_depot(conn)?;
    seed_settings(conn)?;

    Ok(())
}

fn seed_schema_version(conn: &Connection) -> Result<()> {
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM schema_version", [], |r| r.get(0))?;

    if count == 0 {
        conn.execute("INSERT INTO schema_version(version) VALUES(1)", [])?;
    }

    Ok(())
}

fn seed_admin(conn: &Connection) -> Result<()> {
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM users", [], |r| r.get(0))?;

    if count == 0 {
        conn.execute(
            "
            INSERT INTO users
            (
                uuid,
                nom,
                prenom,
                email,
                password,
                role,
                actif,
                created_at
            )
            VALUES
            (
                ?1,
                ?2,
                ?3,
                ?4,
                ?5,
                'ADMIN',
                1,
                ?6
            )
            ",
            params![
                generate_uuid(),
                "Administrateur",
                "Système",
                "admin@gc.local",
                "admin123",
                now()
            ],
        )?;
    }

    Ok(())
}

fn seed_categories(conn: &Connection) -> Result<()> {
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM categories", [], |r| r.get(0))?;

    if count > 0 {
        return Ok(());
    }

    let categories = vec![
        "Informatique",
        "Téléphonie",
        "Bureautique",
        "Consommables",
        "Accessoires",
    ];

    for nom in categories {
        conn.execute(
            "
            INSERT INTO categories
            (
                uuid,
                nom,
                actif,
                created_at
            )
            VALUES
            (
                ?1,
                ?2,
                1,
                ?3
            )
            ",
            params![generate_uuid(), nom, now()],
        )?;
    }

    Ok(())
}

fn seed_unites(conn: &Connection) -> Result<()> {
    let values = vec![
        ("Pièce", "Pcs"),
        ("Kilogramme", "Kg"),
        ("Gramme", "g"),
        ("Litre", "L"),
        ("Mètre", "m"),
        ("Carton", "Ctn"),
        ("Boîte", "Bte"),
        ("Paquet", "Pkt"),
    ];

    for (nom, abbr) in values {
        conn.execute(
            "
            INSERT INTO unites (
                uuid,
                nom,
                abreviation,
                actif,
                created_at
            )
            SELECT ?1, ?2, ?3, 1, ?4
            WHERE NOT EXISTS (
                SELECT 1
                FROM unites
                WHERE LOWER(TRIM(nom)) = LOWER(TRIM(?2))
                  AND LOWER(TRIM(COALESCE(abreviation, '')))
                      = LOWER(TRIM(?3))
                  AND deleted_at IS NULL
            )
            ",
            rusqlite::params![generate_uuid(), nom, abbr, now(),],
        )?;
    }

    Ok(())
}

fn seed_depot(conn: &Connection) -> Result<()> {
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM depots", [], |r| r.get(0))?;

    if count > 0 {
        return Ok(());
    }

    conn.execute(
        "
        INSERT INTO depots
        (
            uuid,
            nom,
            responsable,
            actif,
            created_at
        )
        VALUES
        (
            ?1,
            'Dépôt Principal',
            'Administrateur',
            1,
            ?2
        )
        ",
        params![generate_uuid(), now()],
    )?;

    Ok(())
}

fn seed_settings(conn: &Connection) -> Result<()> {
    let settings = vec![
        ("company_name", "Ma Société"),
        ("company_phone", ""),
        ("company_email", ""),
        ("company_address", ""),
        ("company_logo", ""),
        ("company_ice", ""),
        ("company_rc", ""),
        ("company_if", ""),
        ("company_patente", ""),
        ("currency", "MAD"),
        ("language", "fr"),
        ("theme", "light"),
        ("default_tva", "20"),
        ("bank_name", ""),
        ("bank_iban", ""),
        ("bank_swift", ""),
        ("print_header_note", ""),
        ("print_logo_position", "left"),
        ("print_blocks_facture", "{\"company\":true,\"client\":true,\"meta\":true,\"notes\":true,\"table\":true,\"totals\":true,\"footer\":true,\"bank\":true,\"reference\":true}"),
        ("print_blocks_devis", "{\"company\":true,\"client\":true,\"meta\":true,\"notes\":true,\"table\":true,\"totals\":true,\"footer\":true,\"bank\":true,\"reference\":true}"),
        ("print_blocks_bc", "{\"company\":true,\"client\":true,\"meta\":true,\"notes\":true,\"table\":true,\"totals\":true,\"footer\":true,\"bank\":true,\"reference\":true}"),
        ("print_blocks_br", "{\"company\":true,\"client\":true,\"meta\":true,\"notes\":true,\"table\":true,\"totals\":true,\"footer\":true,\"bank\":true,\"reference\":true}"),
        ("ticket_printer", ""),
        ("a4_printer", ""),
    ];

    for (key, value) in settings {
        conn.execute(
            "
            INSERT OR IGNORE INTO parametres
            (
                cle,
                valeur
            )
            VALUES
            (
                ?1,
                ?2
            )
            ",
            params![key, value],
        )?;
    }

    Ok(())
}
