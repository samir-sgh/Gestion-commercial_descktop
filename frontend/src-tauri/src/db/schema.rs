use rusqlite::{Connection, Result};

pub fn create_schema(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS schema_version (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            version INTEGER NOT NULL,
            applied_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            nom TEXT NOT NULL,
            prenom TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            role TEXT NOT NULL,
            actif INTEGER DEFAULT 1,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS role_permissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            role TEXT NOT NULL,
            permission TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(role, permission)
        );

        CREATE TABLE IF NOT EXISTS clients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            nom TEXT NOT NULL,
            prenom TEXT,
            email TEXT,
            telephone TEXT,
            adresse TEXT,
            ville TEXT,
            ice TEXT,
            type TEXT DEFAULT 'PARTICULIER',
            actif INTEGER DEFAULT 1,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            nom TEXT NOT NULL UNIQUE,
            description TEXT,
            parent_id INTEGER,
            actif INTEGER DEFAULT 1,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(parent_id) REFERENCES categories(id)
        );

        CREATE TABLE IF NOT EXISTS marques (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            nom TEXT NOT NULL UNIQUE,
            logo TEXT,
            actif INTEGER DEFAULT 1,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS unites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            nom TEXT NOT NULL,
            abreviation TEXT,
            actif INTEGER DEFAULT 1,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS depots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            nom TEXT NOT NULL,
            adresse TEXT,
            telephone TEXT,
            responsable TEXT,
            actif INTEGER DEFAULT 1,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS depot_emplacements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            depot_id INTEGER NOT NULL,
            parent_id INTEGER,
            code TEXT NOT NULL,
            nom TEXT NOT NULL,
            type TEXT DEFAULT 'EMPLACEMENT',
            actif INTEGER DEFAULT 1,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            deleted_at TEXT,
            FOREIGN KEY(depot_id) REFERENCES depots(id),
            FOREIGN KEY(parent_id) REFERENCES depot_emplacements(id)
        );

        CREATE TABLE IF NOT EXISTS fournisseurs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            nom TEXT NOT NULL,
            email TEXT,
            telephone TEXT,
            adresse TEXT,
            ville TEXT,
            type TEXT DEFAULT 'PARTICULIER',
            ice TEXT,
            rc TEXT,
            delai_livraison INTEGER,
            actif INTEGER DEFAULT 1,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS produits (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            nom TEXT NOT NULL,
            reference TEXT NOT NULL UNIQUE,
            description TEXT,
            categorie_id INTEGER,
            marque_id INTEGER,
            unite_id INTEGER,
            depot_id INTEGER,
            tva REAL DEFAULT 20,
            prix_achat REAL DEFAULT 0,
            prix_vente REAL DEFAULT 0,
            prix_gros REAL DEFAULT 0,
            quantite REAL DEFAULT 0,
            seuil_min REAL DEFAULT 0,
            code_barre TEXT,
            actif INTEGER DEFAULT 1,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(categorie_id) REFERENCES categories(id),
            FOREIGN KEY(marque_id) REFERENCES marques(id),
            FOREIGN KEY(unite_id) REFERENCES unites(id),
            FOREIGN KEY(depot_id) REFERENCES depots(id)
        );

        CREATE TABLE IF NOT EXISTS produit_price_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            produit_id INTEGER NOT NULL,
            prix_achat_old REAL DEFAULT 0,
            prix_achat_new REAL DEFAULT 0,
            prix_vente_old REAL DEFAULT 0,
            prix_vente_new REAL DEFAULT 0,
            prix_gros_old REAL DEFAULT 0,
            prix_gros_new REAL DEFAULT 0,
            tva_old REAL DEFAULT 0,
            tva_new REAL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(produit_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS produit_images (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            produit_id INTEGER NOT NULL,
            image_path TEXT NOT NULL,
            ordre INTEGER DEFAULT 1,
            is_principal INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(produit_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS promotions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            produit_id INTEGER NOT NULL,
            nom TEXT NOT NULL,
            prix REAL DEFAULT 0,
            pourcentage REAL DEFAULT 0,
            date_debut TEXT,
            date_fin TEXT,
            active INTEGER DEFAULT 1,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(produit_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS produit_fournisseurs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            produit_id INTEGER NOT NULL,
            fournisseur_id INTEGER NOT NULL,
            reference_fournisseur TEXT,
            prix_achat REAL DEFAULT 0,
            delai_livraison INTEGER,
            is_default INTEGER DEFAULT 0,
            actif INTEGER DEFAULT 1,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(produit_id) REFERENCES produits(id),
            FOREIGN KEY(fournisseur_id) REFERENCES fournisseurs(id)
        );

        CREATE TABLE IF NOT EXISTS stock_actuel (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            produit_id INTEGER NOT NULL,
            depot_id INTEGER NOT NULL,
            emplacement_id INTEGER,
            quantite REAL DEFAULT 0,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(produit_id) REFERENCES produits(id),
            FOREIGN KEY(depot_id) REFERENCES depots(id),
            FOREIGN KEY(emplacement_id) REFERENCES depot_emplacements(id),
            UNIQUE(produit_id, depot_id)
        );

        CREATE TABLE IF NOT EXISTS stock_lots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            produit_id INTEGER NOT NULL,
            depot_id INTEGER NOT NULL,
            emplacement_id INTEGER,
            numero_lot TEXT,
            numero_serie TEXT,
            quantite REAL DEFAULT 0,
            date_expiration TEXT,
            statut TEXT DEFAULT 'ACTIF',
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            deleted_at TEXT,
            FOREIGN KEY(produit_id) REFERENCES produits(id),
            FOREIGN KEY(depot_id) REFERENCES depots(id),
            FOREIGN KEY(emplacement_id) REFERENCES depot_emplacements(id)
        );

        CREATE TABLE IF NOT EXISTS stock_mouvements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            produit_id INTEGER NOT NULL,
            depot_id INTEGER,
            lot_id INTEGER,
            emplacement_id INTEGER,
            type TEXT NOT NULL,
            quantite REAL DEFAULT 0,
            stock_avant REAL DEFAULT 0,
            stock_apres REAL DEFAULT 0,
            reference_document TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(produit_id) REFERENCES produits(id),
            FOREIGN KEY(depot_id) REFERENCES depots(id),
            FOREIGN KEY(lot_id) REFERENCES stock_lots(id),
            FOREIGN KEY(emplacement_id) REFERENCES depot_emplacements(id)
        );

        CREATE TABLE IF NOT EXISTS devis (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            numero TEXT NOT NULL UNIQUE,
            client_id INTEGER NOT NULL,
            date_emission TEXT,
            date_validite TEXT,
            statut TEXT DEFAULT 'ENVOYE',
            remise_globale REAL DEFAULT 0,
            total_ht REAL DEFAULT 0,
            total_tva REAL DEFAULT 0,
            total_ttc REAL DEFAULT 0,
            notes_client TEXT,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(client_id) REFERENCES clients(id)
        );

        CREATE TABLE IF NOT EXISTS devis_lignes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            devis_id INTEGER NOT NULL,
            produit_id INTEGER,
            description TEXT NOT NULL,
            quantite REAL DEFAULT 1,
            prix_unitaire_ht REAL DEFAULT 0,
            remise REAL DEFAULT 0,
            total_ht REAL DEFAULT 0,
            FOREIGN KEY(devis_id) REFERENCES devis(id),
            FOREIGN KEY(produit_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS factures (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            numero TEXT NOT NULL UNIQUE,
            devis_id INTEGER,
            client_id INTEGER NOT NULL,
            type TEXT DEFAULT 'FACTURE',
            etat TEXT DEFAULT 'BROUILLON',
            date_emission TEXT,
            date_echeance TEXT,
            remise_globale REAL DEFAULT 0,
            total_ht REAL DEFAULT 0,
            total_tva REAL DEFAULT 0,
            total_ttc REAL DEFAULT 0,
            montant_paye REAL DEFAULT 0,
            solde_restant REAL DEFAULT 0,
            notes_client TEXT,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(devis_id) REFERENCES devis(id),
            FOREIGN KEY(client_id) REFERENCES clients(id)
        );

        CREATE TABLE IF NOT EXISTS facture_lignes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            facture_id INTEGER NOT NULL,
            produit_id INTEGER,
            description TEXT NOT NULL,
            quantite REAL DEFAULT 1,
            prix_unitaire_ht REAL DEFAULT 0,
            remise REAL DEFAULT 0,
            total_ht REAL DEFAULT 0,
            FOREIGN KEY(facture_id) REFERENCES factures(id),
            FOREIGN KEY(produit_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS paiements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            numero_recu TEXT NOT NULL UNIQUE,
            facture_id INTEGER NOT NULL,
            caisse_session_id INTEGER,
            montant REAL DEFAULT 0,
            mode TEXT NOT NULL,
            reference TEXT,
            date TEXT DEFAULT CURRENT_TIMESTAMP,
            notes TEXT,
            FOREIGN KEY(facture_id) REFERENCES factures(id),
            FOREIGN KEY(caisse_session_id) REFERENCES caisse_sessions(id)
        );

        CREATE TABLE IF NOT EXISTS caisse_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            user_id INTEGER NOT NULL,
            opened_at TEXT NOT NULL,
            closed_at TEXT,
            montant_ouverture REAL DEFAULT 0,
            montant_fermeture REAL,
            ecart REAL,
            notes TEXT,
            statut TEXT NOT NULL DEFAULT 'OUVERTE',
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS inventaire_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            depot_id INTEGER NOT NULL,
            user_id INTEGER,
            statut TEXT NOT NULL DEFAULT 'BROUILLON',
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            validated_at TEXT,
            FOREIGN KEY(depot_id) REFERENCES depots(id),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS inventaire_lignes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            session_id INTEGER NOT NULL,
            produit_id INTEGER NOT NULL,
            quantite_systeme REAL DEFAULT 0,
            quantite_comptee REAL DEFAULT 0,
            ecart REAL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(session_id) REFERENCES inventaire_sessions(id),
            FOREIGN KEY(produit_id) REFERENCES produits(id),
            UNIQUE(session_id, produit_id)
        );

        CREATE TABLE IF NOT EXISTS backups (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            filename TEXT NOT NULL,
            path TEXT NOT NULL,
            size_bytes INTEGER DEFAULT 0,
            status TEXT DEFAULT 'SUCCESS',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            user_id INTEGER,
            module TEXT NOT NULL,
            action TEXT NOT NULL,
            entity_id INTEGER,
            entity_name TEXT,
            status TEXT NOT NULL,
            message TEXT,
            ip TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            user_id INTEGER,
            module TEXT NOT NULL,
            entity_id INTEGER,
            field_name TEXT,
            old_value TEXT,
            new_value TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS parametres (
            cle TEXT PRIMARY KEY,
            valeur TEXT
        );

        CREATE TABLE IF NOT EXISTS production_boms (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            produit_fini_id INTEGER NOT NULL UNIQUE,
            nom TEXT NOT NULL,
            quantite_base REAL DEFAULT 1,
            actif INTEGER DEFAULT 1,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT,
            FOREIGN KEY(produit_fini_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS production_bom_lignes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            bom_id INTEGER NOT NULL,
            composant_id INTEGER NOT NULL,
            quantite REAL DEFAULT 1,
            cout_unitaire REAL DEFAULT 0,
            FOREIGN KEY(bom_id) REFERENCES production_boms(id),
            FOREIGN KEY(composant_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS ordres_fabrication (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            numero TEXT NOT NULL UNIQUE,
            bom_id INTEGER NOT NULL,
            produit_fini_id INTEGER NOT NULL,
            depot_id INTEGER NOT NULL,
            quantite REAL DEFAULT 1,
            statut TEXT DEFAULT 'BROUILLON',
            cout_matiere REAL DEFAULT 0,
            cout_production REAL DEFAULT 0,
            date_prevue TEXT,
            date_validation TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(bom_id) REFERENCES production_boms(id),
            FOREIGN KEY(produit_fini_id) REFERENCES produits(id),
            FOREIGN KEY(depot_id) REFERENCES depots(id)
        );

        CREATE TABLE IF NOT EXISTS ordre_fabrication_lignes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            ordre_id INTEGER NOT NULL,
            composant_id INTEGER NOT NULL,
            quantite_prevue REAL DEFAULT 0,
            quantite_consommee REAL DEFAULT 0,
            cout_unitaire REAL DEFAULT 0,
            cout_total REAL DEFAULT 0,
            FOREIGN KEY(ordre_id) REFERENCES ordres_fabrication(id),
            FOREIGN KEY(composant_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS maintenance_equipements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            code TEXT NOT NULL UNIQUE,
            nom TEXT NOT NULL,
            type TEXT,
            marque TEXT,
            modele TEXT,
            numero_serie TEXT,
            localisation TEXT,
            date_mise_service TEXT,
            statut TEXT DEFAULT 'ACTIF',
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS maintenance_interventions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            numero TEXT NOT NULL UNIQUE,
            equipement_id INTEGER NOT NULL,
            depot_id INTEGER,
            type TEXT DEFAULT 'PREVENTIVE',
            priorite TEXT DEFAULT 'NORMALE',
            statut TEXT DEFAULT 'PLANIFIEE',
            date_prevue TEXT,
            date_debut TEXT,
            date_fin TEXT,
            technicien TEXT,
            description TEXT,
            diagnostic TEXT,
            solution TEXT,
            cout_pieces REAL DEFAULT 0,
            cout_main_oeuvre REAL DEFAULT 0,
            cout_total REAL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(equipement_id) REFERENCES maintenance_equipements(id),
            FOREIGN KEY(depot_id) REFERENCES depots(id)
        );

        CREATE TABLE IF NOT EXISTS maintenance_intervention_pieces (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            intervention_id INTEGER NOT NULL,
            produit_id INTEGER NOT NULL,
            quantite REAL DEFAULT 1,
            cout_unitaire REAL DEFAULT 0,
            cout_total REAL DEFAULT 0,
            FOREIGN KEY(intervention_id) REFERENCES maintenance_interventions(id),
            FOREIGN KEY(produit_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS qualite_controles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            numero TEXT NOT NULL UNIQUE,
            bon_reception_id INTEGER,
            statut TEXT DEFAULT 'BROUILLON',
            resultat TEXT DEFAULT 'EN_ATTENTE',
            controleur TEXT,
            date_controle TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(bon_reception_id) REFERENCES bons_reception(id)
        );

        CREATE TABLE IF NOT EXISTS qualite_non_conformites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            controle_id INTEGER,
            bon_reception_id INTEGER,
            produit_id INTEGER,
            type TEXT DEFAULT 'RECEPTION',
            gravite TEXT DEFAULT 'MINEURE',
            statut TEXT DEFAULT 'OUVERTE',
            description TEXT NOT NULL,
            decision TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            closed_at TEXT,
            FOREIGN KEY(controle_id) REFERENCES qualite_controles(id),
            FOREIGN KEY(bon_reception_id) REFERENCES bons_reception(id),
            FOREIGN KEY(produit_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS qualite_actions_correctives (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            non_conformite_id INTEGER NOT NULL,
            titre TEXT NOT NULL,
            responsable TEXT,
            statut TEXT DEFAULT 'A_FAIRE',
            date_echeance TEXT,
            date_realisation TEXT,
            description TEXT,
            resultat TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(non_conformite_id) REFERENCES qualite_non_conformites(id)
        );

        CREATE TABLE IF NOT EXISTS qualite_documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            controle_id INTEGER,
            non_conformite_id INTEGER,
            titre TEXT NOT NULL,
            type_document TEXT,
            chemin TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(controle_id) REFERENCES qualite_controles(id),
            FOREIGN KEY(non_conformite_id) REFERENCES qualite_non_conformites(id)
        );

        CREATE TABLE IF NOT EXISTS crm_relances (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            client_id INTEGER NOT NULL,
            type TEXT DEFAULT 'APPEL',
            sujet TEXT NOT NULL,
            statut TEXT DEFAULT 'A_FAIRE',
            date_prevue TEXT,
            date_realisation TEXT,
            responsable TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(client_id) REFERENCES clients(id)
        );

        CREATE TABLE IF NOT EXISTS crm_echeances (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            client_id INTEGER NOT NULL,
            titre TEXT NOT NULL,
            type TEXT DEFAULT 'COMMERCIALE',
            statut TEXT DEFAULT 'A_FAIRE',
            date_echeance TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(client_id) REFERENCES clients(id)
        );

        CREATE TABLE IF NOT EXISTS crm_opportunites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            client_id INTEGER NOT NULL,
            titre TEXT NOT NULL,
            etape TEXT DEFAULT 'NOUVELLE',
            statut TEXT DEFAULT 'OUVERTE',
            montant_estime REAL DEFAULT 0,
            probabilite REAL DEFAULT 0,
            date_cloture_prevue TEXT,
            source TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            closed_at TEXT,
            FOREIGN KEY(client_id) REFERENCES clients(id)
        );

        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            user_id INTEGER,
            type TEXT DEFAULT 'INFO',
            titre TEXT NOT NULL,
            message TEXT,
            module TEXT,
            entity_id INTEGER,
            lu INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            read_at TEXT,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS messages_internes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            expediteur_id INTEGER NOT NULL,
            destinataire_id INTEGER NOT NULL,
            sujet TEXT NOT NULL,
            contenu TEXT NOT NULL,
            lu INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            read_at TEXT,
            FOREIGN KEY(expediteur_id) REFERENCES users(id),
            FOREIGN KEY(destinataire_id) REFERENCES users(id)
        );

        
        CREATE INDEX IF NOT EXISTS idx_produit_images_produit ON produit_images(produit_id);
        CREATE INDEX IF NOT EXISTS idx_produit_price_history_produit ON produit_price_history(produit_id);
        CREATE INDEX IF NOT EXISTS idx_promotions_produit ON promotions(produit_id);
        CREATE INDEX IF NOT EXISTS idx_stock_actuel_produit_depot ON stock_actuel(produit_id, depot_id);
        CREATE INDEX IF NOT EXISTS idx_stock_mouvements_produit ON stock_mouvements(produit_id);
        CREATE INDEX IF NOT EXISTS idx_depot_emplacements_depot ON depot_emplacements(depot_id);
        CREATE INDEX IF NOT EXISTS idx_stock_lots_produit ON stock_lots(produit_id);
        CREATE INDEX IF NOT EXISTS idx_stock_lots_depot ON stock_lots(depot_id);
        CREATE INDEX IF NOT EXISTS idx_stock_lots_expiration ON stock_lots(date_expiration);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_depot_emplacements_code_unique
            ON depot_emplacements(depot_id, code)
            WHERE deleted_at IS NULL;
        CREATE INDEX IF NOT EXISTS idx_inventaire_sessions_depot ON inventaire_sessions(depot_id);
        CREATE INDEX IF NOT EXISTS idx_inventaire_lignes_session ON inventaire_lignes(session_id);
        CREATE INDEX IF NOT EXISTS idx_clients_nom ON clients(nom);
        CREATE INDEX IF NOT EXISTS idx_devis_numero ON devis(numero);
        CREATE INDEX IF NOT EXISTS idx_factures_numero ON factures(numero);
        CREATE INDEX IF NOT EXISTS idx_production_boms_produit ON production_boms(produit_fini_id);
        CREATE INDEX IF NOT EXISTS idx_ordres_fabrication_statut ON ordres_fabrication(statut);
        CREATE INDEX IF NOT EXISTS idx_maintenance_interventions_equipement ON maintenance_interventions(equipement_id);
        CREATE INDEX IF NOT EXISTS idx_maintenance_interventions_statut ON maintenance_interventions(statut);
        CREATE INDEX IF NOT EXISTS idx_qualite_controles_reception ON qualite_controles(bon_reception_id);
        CREATE INDEX IF NOT EXISTS idx_qualite_nc_statut ON qualite_non_conformites(statut);
        CREATE INDEX IF NOT EXISTS idx_crm_relances_client ON crm_relances(client_id);
        CREATE INDEX IF NOT EXISTS idx_crm_echeances_client ON crm_echeances(client_id);
        CREATE INDEX IF NOT EXISTS idx_crm_opportunites_client ON crm_opportunites(client_id);
        CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, lu);
        CREATE INDEX IF NOT EXISTS idx_messages_destinataire ON messages_internes(destinataire_id, lu);
        
        ",
    )?;

    migrate_paiements_numero_recu(conn)?;

    migrate_categories_table(conn)?;
    migrate_marques_table(conn)?;
    migrate_unites_table(conn)?;
    cleanup_duplicate_unites(conn)?;
    migrate_depots_table(conn)?;
    migrate_fournisseurs_table(conn)?;
    migrate_users_table(conn)?;
    migrate_role_permissions_table(conn)?;

    migrate_produits_table(conn)?;
    migrate_produit_price_history_table(conn)?;
    migrate_produit_fournisseurs_table(conn)?;

    migrate_clients_table(conn)?;
    migrate_devis_table(conn)?;
    migrate_factures_table(conn)?;
    migrate_caisse_sessions_table(conn)?;
    migrate_inventaire_tables(conn)?;
    migrate_depot_emplacements_table(conn)?;
    migrate_stock_emplacement(conn)?;
    migrate_stock_lots_table(conn)?;
    migrate_stock_mouvements_lot(conn)?;
    migrate_bons_commande_table(conn)?;
    migrate_bons_reception_table(conn)?;
    migrate_production_tables(conn)?;
    migrate_maintenance_tables(conn)?;
    migrate_qualite_tables(conn)?;
    migrate_crm_tables(conn)?;
    migrate_notifications_tables(conn)?;

    Ok(())
}

fn migrate_notifications_tables(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            user_id INTEGER,
            type TEXT DEFAULT 'INFO',
            titre TEXT NOT NULL,
            message TEXT,
            module TEXT,
            entity_id INTEGER,
            lu INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            read_at TEXT,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS messages_internes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            expediteur_id INTEGER NOT NULL,
            destinataire_id INTEGER NOT NULL,
            sujet TEXT NOT NULL,
            contenu TEXT NOT NULL,
            lu INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            read_at TEXT,
            FOREIGN KEY(expediteur_id) REFERENCES users(id),
            FOREIGN KEY(destinataire_id) REFERENCES users(id)
        );

        CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, lu);
        CREATE INDEX IF NOT EXISTS idx_messages_destinataire ON messages_internes(destinataire_id, lu);
        ",
    )?;
    Ok(())
}

fn migrate_crm_tables(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS crm_relances (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            client_id INTEGER NOT NULL,
            type TEXT DEFAULT 'APPEL',
            sujet TEXT NOT NULL,
            statut TEXT DEFAULT 'A_FAIRE',
            date_prevue TEXT,
            date_realisation TEXT,
            responsable TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(client_id) REFERENCES clients(id)
        );

        CREATE TABLE IF NOT EXISTS crm_echeances (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            client_id INTEGER NOT NULL,
            titre TEXT NOT NULL,
            type TEXT DEFAULT 'COMMERCIALE',
            statut TEXT DEFAULT 'A_FAIRE',
            date_echeance TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(client_id) REFERENCES clients(id)
        );

        CREATE TABLE IF NOT EXISTS crm_opportunites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            client_id INTEGER NOT NULL,
            titre TEXT NOT NULL,
            etape TEXT DEFAULT 'NOUVELLE',
            statut TEXT DEFAULT 'OUVERTE',
            montant_estime REAL DEFAULT 0,
            probabilite REAL DEFAULT 0,
            date_cloture_prevue TEXT,
            source TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            closed_at TEXT,
            FOREIGN KEY(client_id) REFERENCES clients(id)
        );

        CREATE INDEX IF NOT EXISTS idx_crm_relances_client ON crm_relances(client_id);
        CREATE INDEX IF NOT EXISTS idx_crm_echeances_client ON crm_echeances(client_id);
        CREATE INDEX IF NOT EXISTS idx_crm_opportunites_client ON crm_opportunites(client_id);
        ",
    )?;

    Ok(())
}

fn migrate_qualite_tables(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS qualite_controles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            numero TEXT NOT NULL UNIQUE,
            bon_reception_id INTEGER,
            statut TEXT DEFAULT 'BROUILLON',
            resultat TEXT DEFAULT 'EN_ATTENTE',
            controleur TEXT,
            date_controle TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(bon_reception_id) REFERENCES bons_reception(id)
        );

        CREATE TABLE IF NOT EXISTS qualite_non_conformites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            controle_id INTEGER,
            bon_reception_id INTEGER,
            produit_id INTEGER,
            type TEXT DEFAULT 'RECEPTION',
            gravite TEXT DEFAULT 'MINEURE',
            statut TEXT DEFAULT 'OUVERTE',
            description TEXT NOT NULL,
            decision TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            closed_at TEXT,
            FOREIGN KEY(controle_id) REFERENCES qualite_controles(id),
            FOREIGN KEY(bon_reception_id) REFERENCES bons_reception(id),
            FOREIGN KEY(produit_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS qualite_actions_correctives (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            non_conformite_id INTEGER NOT NULL,
            titre TEXT NOT NULL,
            responsable TEXT,
            statut TEXT DEFAULT 'A_FAIRE',
            date_echeance TEXT,
            date_realisation TEXT,
            description TEXT,
            resultat TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(non_conformite_id) REFERENCES qualite_non_conformites(id)
        );

        CREATE TABLE IF NOT EXISTS qualite_documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            controle_id INTEGER,
            non_conformite_id INTEGER,
            titre TEXT NOT NULL,
            type_document TEXT,
            chemin TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(controle_id) REFERENCES qualite_controles(id),
            FOREIGN KEY(non_conformite_id) REFERENCES qualite_non_conformites(id)
        );

        CREATE INDEX IF NOT EXISTS idx_qualite_controles_reception ON qualite_controles(bon_reception_id);
        CREATE INDEX IF NOT EXISTS idx_qualite_nc_statut ON qualite_non_conformites(statut);
        ",
    )?;

    Ok(())
}

fn migrate_maintenance_tables(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS maintenance_equipements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            code TEXT NOT NULL UNIQUE,
            nom TEXT NOT NULL,
            type TEXT,
            marque TEXT,
            modele TEXT,
            numero_serie TEXT,
            localisation TEXT,
            date_mise_service TEXT,
            statut TEXT DEFAULT 'ACTIF',
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS maintenance_interventions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            numero TEXT NOT NULL UNIQUE,
            equipement_id INTEGER NOT NULL,
            depot_id INTEGER,
            type TEXT DEFAULT 'PREVENTIVE',
            priorite TEXT DEFAULT 'NORMALE',
            statut TEXT DEFAULT 'PLANIFIEE',
            date_prevue TEXT,
            date_debut TEXT,
            date_fin TEXT,
            technicien TEXT,
            description TEXT,
            diagnostic TEXT,
            solution TEXT,
            cout_pieces REAL DEFAULT 0,
            cout_main_oeuvre REAL DEFAULT 0,
            cout_total REAL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(equipement_id) REFERENCES maintenance_equipements(id),
            FOREIGN KEY(depot_id) REFERENCES depots(id)
        );

        CREATE TABLE IF NOT EXISTS maintenance_intervention_pieces (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            intervention_id INTEGER NOT NULL,
            produit_id INTEGER NOT NULL,
            quantite REAL DEFAULT 1,
            cout_unitaire REAL DEFAULT 0,
            cout_total REAL DEFAULT 0,
            FOREIGN KEY(intervention_id) REFERENCES maintenance_interventions(id),
            FOREIGN KEY(produit_id) REFERENCES produits(id)
        );

        CREATE INDEX IF NOT EXISTS idx_maintenance_interventions_equipement ON maintenance_interventions(equipement_id);
        CREATE INDEX IF NOT EXISTS idx_maintenance_interventions_statut ON maintenance_interventions(statut);
        ",
    )?;

    Ok(())
}

fn migrate_production_tables(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS production_boms (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            produit_fini_id INTEGER NOT NULL UNIQUE,
            nom TEXT NOT NULL,
            quantite_base REAL DEFAULT 1,
            actif INTEGER DEFAULT 1,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT,
            FOREIGN KEY(produit_fini_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS production_bom_lignes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            bom_id INTEGER NOT NULL,
            composant_id INTEGER NOT NULL,
            quantite REAL DEFAULT 1,
            cout_unitaire REAL DEFAULT 0,
            FOREIGN KEY(bom_id) REFERENCES production_boms(id),
            FOREIGN KEY(composant_id) REFERENCES produits(id)
        );

        CREATE TABLE IF NOT EXISTS ordres_fabrication (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            numero TEXT NOT NULL UNIQUE,
            bom_id INTEGER NOT NULL,
            produit_fini_id INTEGER NOT NULL,
            depot_id INTEGER NOT NULL,
            quantite REAL DEFAULT 1,
            statut TEXT DEFAULT 'BROUILLON',
            cout_matiere REAL DEFAULT 0,
            cout_production REAL DEFAULT 0,
            date_prevue TEXT,
            date_validation TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(bom_id) REFERENCES production_boms(id),
            FOREIGN KEY(produit_fini_id) REFERENCES produits(id),
            FOREIGN KEY(depot_id) REFERENCES depots(id)
        );

        CREATE TABLE IF NOT EXISTS ordre_fabrication_lignes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            ordre_id INTEGER NOT NULL,
            composant_id INTEGER NOT NULL,
            quantite_prevue REAL DEFAULT 0,
            quantite_consommee REAL DEFAULT 0,
            cout_unitaire REAL DEFAULT 0,
            cout_total REAL DEFAULT 0,
            FOREIGN KEY(ordre_id) REFERENCES ordres_fabrication(id),
            FOREIGN KEY(composant_id) REFERENCES produits(id)
        );

        CREATE INDEX IF NOT EXISTS idx_production_boms_produit ON production_boms(produit_fini_id);
        CREATE INDEX IF NOT EXISTS idx_ordres_fabrication_statut ON ordres_fabrication(statut);
        ",
    )?;

    Ok(())
}

fn migrate_depot_emplacements_table(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS depot_emplacements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            depot_id INTEGER NOT NULL,
            parent_id INTEGER,
            code TEXT NOT NULL,
            nom TEXT NOT NULL,
            type TEXT DEFAULT 'EMPLACEMENT',
            actif INTEGER DEFAULT 1,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            deleted_at TEXT,
            FOREIGN KEY(depot_id) REFERENCES depots(id),
            FOREIGN KEY(parent_id) REFERENCES depot_emplacements(id)
        );

        CREATE INDEX IF NOT EXISTS idx_depot_emplacements_depot ON depot_emplacements(depot_id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_depot_emplacements_code_unique
            ON depot_emplacements(depot_id, code)
            WHERE deleted_at IS NULL;
        ",
    )?;

    Ok(())
}

fn migrate_stock_emplacement(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "stock_actuel", "emplacement_id", "INTEGER")?;
    conn.execute_batch(
        "
        CREATE INDEX IF NOT EXISTS idx_stock_actuel_emplacement ON stock_actuel(emplacement_id);
        ",
    )?;

    Ok(())
}

fn migrate_stock_lots_table(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS stock_lots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            produit_id INTEGER NOT NULL,
            depot_id INTEGER NOT NULL,
            emplacement_id INTEGER,
            numero_lot TEXT,
            numero_serie TEXT,
            quantite REAL DEFAULT 0,
            date_expiration TEXT,
            statut TEXT DEFAULT 'ACTIF',
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            deleted_at TEXT,
            FOREIGN KEY(produit_id) REFERENCES produits(id),
            FOREIGN KEY(depot_id) REFERENCES depots(id),
            FOREIGN KEY(emplacement_id) REFERENCES depot_emplacements(id)
        );

        CREATE INDEX IF NOT EXISTS idx_stock_lots_produit ON stock_lots(produit_id);
        CREATE INDEX IF NOT EXISTS idx_stock_lots_depot ON stock_lots(depot_id);
        CREATE INDEX IF NOT EXISTS idx_stock_lots_expiration ON stock_lots(date_expiration);
        ",
    )?;

    Ok(())
}

fn migrate_stock_mouvements_lot(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "stock_mouvements", "lot_id", "INTEGER")?;
    add_column_if_missing(conn, "stock_mouvements", "emplacement_id", "INTEGER")?;
    conn.execute_batch(
        "
        CREATE INDEX IF NOT EXISTS idx_stock_mouvements_lot ON stock_mouvements(lot_id);
        CREATE INDEX IF NOT EXISTS idx_stock_mouvements_emplacement ON stock_mouvements(emplacement_id);
        ",
    )?;

    Ok(())
}

fn migrate_inventaire_tables(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS inventaire_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            depot_id INTEGER NOT NULL,
            user_id INTEGER,
            statut TEXT NOT NULL DEFAULT 'BROUILLON',
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            validated_at TEXT,
            FOREIGN KEY(depot_id) REFERENCES depots(id),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS inventaire_lignes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            session_id INTEGER NOT NULL,
            produit_id INTEGER NOT NULL,
            quantite_systeme REAL DEFAULT 0,
            quantite_comptee REAL DEFAULT 0,
            ecart REAL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(session_id) REFERENCES inventaire_sessions(id),
            FOREIGN KEY(produit_id) REFERENCES produits(id),
            UNIQUE(session_id, produit_id)
        );

        CREATE INDEX IF NOT EXISTS idx_inventaire_sessions_depot ON inventaire_sessions(depot_id);
        CREATE INDEX IF NOT EXISTS idx_inventaire_lignes_session ON inventaire_lignes(session_id);
        ",
    )?;

    Ok(())
}

fn migrate_produit_price_history_table(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS produit_price_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            produit_id INTEGER NOT NULL,
            prix_achat_old REAL DEFAULT 0,
            prix_achat_new REAL DEFAULT 0,
            prix_vente_old REAL DEFAULT 0,
            prix_vente_new REAL DEFAULT 0,
            prix_gros_old REAL DEFAULT 0,
            prix_gros_new REAL DEFAULT 0,
            tva_old REAL DEFAULT 0,
            tva_new REAL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(produit_id) REFERENCES produits(id)
        );
        CREATE INDEX IF NOT EXISTS idx_produit_price_history_produit ON produit_price_history(produit_id);
        ",
    )?;

    Ok(())
}

fn migrate_role_permissions_table(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS role_permissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            role TEXT NOT NULL,
            permission TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(role, permission)
        );
        CREATE INDEX IF NOT EXISTS idx_role_permissions_role ON role_permissions(role);
        ",
    )?;

    let defaults = [
        (
            "ADMIN",
            [
                "dashboard",
                "clients",
                "caisse",
                "devis",
                "factures",
                "produits",
                "stock",
                "achats",
                "rapports",
                "finance",
                "crm",
                "crm.opportunity",
                "crm.reminder",
                "stock.movement",
                "stock.inventory",
                "stock.locations",
                "stock.lots",
                "stock.picking",
                "achats.validate",
                "quality",
                "quality.corrective",
                "production",
                "production.validate",
                "maintenance",
                "maintenance.close",
                "notifications",
                "messages",
                "parametres",
                "utilisateurs",
                "security.audit",
                "security.restore",
            ]
            .as_slice(),
        ),
        (
            "GESTIONNAIRE_COMMERCIAL",
            [
                "dashboard",
                "clients",
                "caisse",
                "devis",
                "factures",
                "produits",
                "stock",
                "achats",
                "rapports",
                "finance",
                "crm",
                "crm.opportunity",
                "crm.reminder",
                "notifications",
                "messages",
            ]
            .as_slice(),
        ),
        (
            "GESTIONNAIRE_STOCK",
            [
                "dashboard",
                "produits",
                "stock",
                "stock.movement",
                "stock.inventory",
                "stock.locations",
                "stock.lots",
                "stock.picking",
                "achats",
                "quality",
                "production",
                "production.validate",
                "maintenance",
                "maintenance.close",
                "notifications",
                "messages",
            ]
            .as_slice(),
        ),
        (
            "COMPTABLE",
            [
                "dashboard",
                "factures",
                "factures.payment",
                "rapports",
                "finance",
                "notifications",
                "messages",
            ]
            .as_slice(),
        ),
        (
            "VENDEUR",
            [
                "dashboard",
                "clients",
                "caisse",
                "devis",
                "factures",
                "produits",
                "crm",
                "crm.reminder",
                "notifications",
                "messages",
            ]
            .as_slice(),
        ),
    ];

    for (role, permissions) in defaults {
        for permission in permissions {
            conn.execute(
                "INSERT OR IGNORE INTO role_permissions (role, permission) VALUES (?1, ?2)",
                [role, *permission],
            )?;
        }
    }

    Ok(())
}

fn migrate_caisse_sessions_table(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS caisse_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            user_id INTEGER NOT NULL,
            opened_at TEXT NOT NULL,
            closed_at TEXT,
            montant_ouverture REAL DEFAULT 0,
            montant_fermeture REAL,
            ecart REAL,
            notes TEXT,
            statut TEXT NOT NULL DEFAULT 'OUVERTE',
            FOREIGN KEY(user_id) REFERENCES users(id)
        );
        ",
    )?;

    add_column_if_missing(conn, "caisse_sessions", "uuid", "TEXT")?;
    add_column_if_missing(conn, "caisse_sessions", "user_id", "INTEGER")?;
    add_column_if_missing(conn, "caisse_sessions", "opened_at", "TEXT")?;
    add_column_if_missing(conn, "caisse_sessions", "closed_at", "TEXT")?;
    add_column_if_missing(
        conn,
        "caisse_sessions",
        "montant_ouverture",
        "REAL DEFAULT 0",
    )?;
    add_column_if_missing(conn, "caisse_sessions", "montant_fermeture", "REAL")?;
    add_column_if_missing(conn, "caisse_sessions", "ecart", "REAL")?;
    add_column_if_missing(conn, "caisse_sessions", "notes", "TEXT")?;
    add_column_if_missing(conn, "caisse_sessions", "statut", "TEXT DEFAULT 'OUVERTE'")?;
    add_column_if_missing(conn, "paiements", "caisse_session_id", "INTEGER")?;

    conn.execute_batch(
        "
        CREATE INDEX IF NOT EXISTS idx_caisse_sessions_statut ON caisse_sessions(statut);
        CREATE INDEX IF NOT EXISTS idx_paiements_caisse_session ON paiements(caisse_session_id);
        ",
    )?;

    Ok(())
}

fn cleanup_duplicate_unites(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        DELETE FROM unites
        WHERE id NOT IN (
            SELECT MIN(id)
            FROM unites
            GROUP BY LOWER(TRIM(nom)), LOWER(TRIM(COALESCE(abreviation, '')))
        );

        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_unites_nom_abreviation_unique
        ON unites(
            LOWER(TRIM(nom)),
            LOWER(TRIM(COALESCE(abreviation, '')))
        )
        WHERE deleted_at IS NULL;
        ",
    )?;

    Ok(())
}

fn migrate_users_table(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "users", "uuid", "TEXT")?;
    add_column_if_missing(conn, "users", "nom", "TEXT")?;
    add_column_if_missing(conn, "users", "prenom", "TEXT")?;
    add_column_if_missing(conn, "users", "email", "TEXT")?;
    add_column_if_missing(conn, "users", "password", "TEXT")?;
    add_column_if_missing(conn, "users", "role", "TEXT DEFAULT 'VENDEUR'")?;
    add_column_if_missing(conn, "users", "actif", "INTEGER DEFAULT 1")?;
    add_column_if_missing(conn, "users", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "users", "deleted_by", "INTEGER")?;
    add_column_if_missing(
        conn,
        "users",
        "created_at",
        "TEXT DEFAULT CURRENT_TIMESTAMP",
    )?;

    conn.execute("UPDATE users SET actif = 1 WHERE actif IS NULL", [])?;

    conn.execute(
        "UPDATE users SET role = 'VENDEUR' WHERE role IS NULL OR TRIM(role) = ''",
        [],
    )?;

    Ok(())
}

fn column_exists(conn: &Connection, table_name: &str, column_name: &str) -> Result<bool> {
    let sql = format!("PRAGMA table_info({table_name})");
    let mut stmt = conn.prepare(&sql)?;

    let columns = stmt.query_map([], |row| row.get::<_, String>(1))?;

    for column in columns {
        if column? == column_name {
            return Ok(true);
        }
    }

    Ok(false)
}

fn migrate_paiements_numero_recu(conn: &Connection) -> Result<()> {
    if !column_exists(conn, "paiements", "numero_recu")? {
        conn.execute(
            "
            ALTER TABLE paiements
            ADD COLUMN numero_recu TEXT
            ",
            [],
        )?;

        conn.execute(
            "
            UPDATE paiements
            SET numero_recu =
                'REC-' || printf('%06d', id)
            WHERE numero_recu IS NULL
               OR TRIM(numero_recu) = ''
            ",
            [],
        )?;
    }

    conn.execute(
        "
        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_paiements_numero_recu
        ON paiements(numero_recu)
        ",
        [],
    )?;

    Ok(())
}

fn add_column_if_missing(
    conn: &Connection,
    table_name: &str,
    column_name: &str,
    column_definition: &str,
) -> Result<()> {
    if !column_exists(conn, table_name, column_name)? {
        let sql = format!("ALTER TABLE {table_name} ADD COLUMN {column_name} {column_definition}");

        conn.execute(&sql, [])?;
    }

    Ok(())
}

fn migrate_produits_table(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "produits", "uuid", "TEXT")?;
    add_column_if_missing(conn, "produits", "description", "TEXT")?;

    add_column_if_missing(conn, "produits", "categorie_id", "INTEGER")?;
    add_column_if_missing(conn, "produits", "marque_id", "INTEGER")?;
    add_column_if_missing(conn, "produits", "unite_id", "INTEGER")?;
    add_column_if_missing(conn, "produits", "depot_id", "INTEGER")?;

    add_column_if_missing(conn, "produits", "tva", "REAL DEFAULT 20")?;
    add_column_if_missing(conn, "produits", "prix_achat", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "produits", "prix_vente", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "produits", "prix_gros", "REAL DEFAULT 0")?;

    add_column_if_missing(conn, "produits", "quantite", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "produits", "seuil_min", "REAL DEFAULT 0")?;

    add_column_if_missing(conn, "produits", "code_barre", "TEXT")?;
    add_column_if_missing(conn, "produits", "actif", "INTEGER DEFAULT 1")?;

    add_column_if_missing(conn, "produits", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "produits", "deleted_by", "INTEGER")?;
    add_column_if_missing(conn, "produits", "created_at", "TEXT")?;

    conn.execute(
        "
        UPDATE produits
        SET uuid = lower(
            hex(randomblob(4)) || '-' ||
            hex(randomblob(2)) || '-4' ||
            substr(hex(randomblob(2)), 2) || '-' ||
            substr('89ab', abs(random()) % 4 + 1, 1) ||
            substr(hex(randomblob(2)), 2) || '-' ||
            hex(randomblob(6))
        )
        WHERE uuid IS NULL
           OR TRIM(uuid) = ''
        ",
        [],
    )?;

    conn.execute(
        "
        UPDATE produits
        SET created_at = CURRENT_TIMESTAMP
        WHERE created_at IS NULL
           OR TRIM(created_at) = ''
        ",
        [],
    )?;

    conn.execute(
        "
        UPDATE produits
        SET actif = 1
        WHERE actif IS NULL
        ",
        [],
    )?;

    conn.execute(
        "
        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_produits_uuid_unique
        ON produits(uuid)
        ",
        [],
    )?;

    conn.execute(
        "
        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_produits_reference_unique
        ON produits(reference)
        ",
        [],
    )?;

    conn.execute(
        "
        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_produits_code_barre_unique
        ON produits(code_barre)
        WHERE code_barre IS NOT NULL
          AND TRIM(code_barre) != ''
        ",
        [],
    )?;

    Ok(())
}

fn migrate_categories_table(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "categories", "uuid", "TEXT")?;
    add_column_if_missing(conn, "categories", "description", "TEXT")?;
    add_column_if_missing(conn, "categories", "parent_id", "INTEGER")?;
    add_column_if_missing(conn, "categories", "actif", "INTEGER DEFAULT 1")?;
    add_column_if_missing(conn, "categories", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "categories", "deleted_by", "INTEGER")?;
    add_column_if_missing(conn, "categories", "created_at", "TEXT")?;

    conn.execute(
        "
        UPDATE categories
        SET uuid = lower(
            hex(randomblob(4)) || '-' ||
            hex(randomblob(2)) || '-4' ||
            substr(hex(randomblob(2)), 2) || '-' ||
            substr('89ab', abs(random()) % 4 + 1, 1) ||
            substr(hex(randomblob(2)), 2) || '-' ||
            hex(randomblob(6))
        )
        WHERE uuid IS NULL
           OR TRIM(uuid) = ''
        ",
        [],
    )?;

    conn.execute(
        "
        UPDATE categories
        SET actif = 1
        WHERE actif IS NULL
        ",
        [],
    )?;

    conn.execute(
        "
        UPDATE categories
        SET created_at = CURRENT_TIMESTAMP
        WHERE created_at IS NULL
           OR TRIM(created_at) = ''
        ",
        [],
    )?;

    conn.execute(
        "
        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_categories_uuid_unique
        ON categories(uuid)
        ",
        [],
    )?;

    Ok(())
}

fn migrate_marques_table(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "marques", "uuid", "TEXT")?;
    add_column_if_missing(conn, "marques", "logo", "TEXT")?;
    add_column_if_missing(conn, "marques", "actif", "INTEGER DEFAULT 1")?;
    add_column_if_missing(conn, "marques", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "marques", "deleted_by", "INTEGER")?;
    add_column_if_missing(conn, "marques", "created_at", "TEXT")?;

    complete_reference_table(conn, "marques")
}

fn migrate_unites_table(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "unites", "uuid", "TEXT")?;
    add_column_if_missing(conn, "unites", "abreviation", "TEXT")?;
    add_column_if_missing(conn, "unites", "actif", "INTEGER DEFAULT 1")?;
    add_column_if_missing(conn, "unites", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "unites", "deleted_by", "INTEGER")?;
    add_column_if_missing(conn, "unites", "created_at", "TEXT")?;

    complete_reference_table(conn, "unites")
}

fn migrate_depots_table(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "depots", "uuid", "TEXT")?;
    add_column_if_missing(conn, "depots", "adresse", "TEXT")?;
    add_column_if_missing(conn, "depots", "telephone", "TEXT")?;
    add_column_if_missing(conn, "depots", "responsable", "TEXT")?;
    add_column_if_missing(conn, "depots", "actif", "INTEGER DEFAULT 1")?;
    add_column_if_missing(conn, "depots", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "depots", "deleted_by", "INTEGER")?;
    add_column_if_missing(conn, "depots", "created_at", "TEXT")?;

    complete_reference_table(conn, "depots")
}

fn migrate_clients_table(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "clients", "type", "TEXT DEFAULT 'PARTICULIER'")?;
    add_column_if_missing(conn, "clients", "code_postal", "TEXT")?;
    add_column_if_missing(conn, "clients", "pays", "TEXT")?;
    add_column_if_missing(conn, "clients", "if_fiscal", "TEXT")?;
    add_column_if_missing(conn, "clients", "rc", "TEXT")?;
    add_column_if_missing(conn, "clients", "notes", "TEXT")?;
    add_column_if_missing(conn, "clients", "limite_credit", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "clients", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "clients", "deleted_by", "INTEGER")?;

    conn.execute(
        "UPDATE clients SET type = 'PARTICULIER' WHERE type IS NULL OR TRIM(type) = ''",
        [],
    )?;

    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS client_notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            client_id INTEGER NOT NULL,
            contenu TEXT NOT NULL,
            user_id INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(client_id) REFERENCES clients(id),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE INDEX IF NOT EXISTS idx_client_notes_client
        ON client_notes(client_id);
        ",
    )?;

    Ok(())
}

fn migrate_bons_commande_table(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS bons_commande (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            numero TEXT NOT NULL UNIQUE,
            fournisseur_id INTEGER NOT NULL,
            date_emission TEXT,
            date_livraison_prevue TEXT,
            statut TEXT DEFAULT 'EN_ATTENTE',
            total_ht REAL DEFAULT 0,
            total_tva REAL DEFAULT 0,
            total_ttc REAL DEFAULT 0,
            notes TEXT,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(fournisseur_id) REFERENCES fournisseurs(id)
        );

        CREATE TABLE IF NOT EXISTS bons_commande_lignes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            bon_commande_id INTEGER NOT NULL,
            produit_id INTEGER,
            description TEXT NOT NULL,
            quantite REAL DEFAULT 1,
            prix_unitaire_ht REAL DEFAULT 0,
            remise REAL DEFAULT 0,
            total_ht REAL DEFAULT 0,
            FOREIGN KEY(bon_commande_id) REFERENCES bons_commande(id),
            FOREIGN KEY(produit_id) REFERENCES produits(id)
        );

        CREATE INDEX IF NOT EXISTS idx_bons_commande_numero ON bons_commande(numero);
        CREATE INDEX IF NOT EXISTS idx_bons_commande_fournisseur ON bons_commande(fournisseur_id);
        CREATE INDEX IF NOT EXISTS idx_bons_commande_lignes_bc ON bons_commande_lignes(bon_commande_id);
        ",
    )?;

    add_column_if_missing(conn, "bons_commande", "notes", "TEXT")?;
    add_column_if_missing(conn, "bons_commande", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "bons_commande", "deleted_by", "INTEGER")?;
    add_column_if_missing(
        conn,
        "bons_commande",
        "created_at",
        "TEXT DEFAULT CURRENT_TIMESTAMP",
    )?;

    add_column_if_missing(conn, "bons_commande_lignes", "produit_id", "INTEGER")?;
    add_column_if_missing(conn, "bons_commande_lignes", "description", "TEXT")?;
    add_column_if_missing(conn, "bons_commande_lignes", "quantite", "REAL DEFAULT 1")?;
    add_column_if_missing(
        conn,
        "bons_commande_lignes",
        "prix_unitaire_ht",
        "REAL DEFAULT 0",
    )?;
    add_column_if_missing(conn, "bons_commande_lignes", "remise", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "bons_commande_lignes", "total_ht", "REAL DEFAULT 0")?;

    Ok(())
}

fn migrate_devis_table(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "devis", "uuid", "TEXT")?;
    add_column_if_missing(conn, "devis", "numero", "TEXT")?;
    add_column_if_missing(conn, "devis", "client_id", "INTEGER")?;
    add_column_if_missing(conn, "devis", "date_emission", "TEXT")?;
    add_column_if_missing(conn, "devis", "date_validite", "TEXT")?;
    add_column_if_missing(conn, "devis", "statut", "TEXT DEFAULT 'BROUILLON'")?;
    add_column_if_missing(conn, "devis", "remise_globale", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "devis", "total_ht", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "devis", "total_tva", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "devis", "total_ttc", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "devis", "notes_client", "TEXT")?;
    add_column_if_missing(conn, "devis", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "devis", "deleted_by", "INTEGER")?;
    add_column_if_missing(
        conn,
        "devis",
        "created_at",
        "TEXT DEFAULT CURRENT_TIMESTAMP",
    )?;

    add_column_if_missing(conn, "devis_lignes", "uuid", "TEXT")?;
    add_column_if_missing(conn, "devis_lignes", "devis_id", "INTEGER")?;
    add_column_if_missing(conn, "devis_lignes", "produit_id", "INTEGER")?;
    add_column_if_missing(conn, "devis_lignes", "description", "TEXT")?;
    add_column_if_missing(conn, "devis_lignes", "quantite", "REAL DEFAULT 1")?;
    add_column_if_missing(conn, "devis_lignes", "prix_unitaire_ht", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "devis_lignes", "remise", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "devis_lignes", "total_ht", "REAL DEFAULT 0")?;

    conn.execute(
        "UPDATE devis SET statut = 'BROUILLON' WHERE statut IS NULL OR TRIM(statut) = ''",
        [],
    )?;

    Ok(())
}

fn migrate_factures_table(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "factures", "uuid", "TEXT")?;
    add_column_if_missing(conn, "factures", "numero", "TEXT")?;
    add_column_if_missing(conn, "factures", "devis_id", "INTEGER")?;
    add_column_if_missing(conn, "factures", "client_id", "INTEGER")?;
    add_column_if_missing(conn, "factures", "type", "TEXT DEFAULT 'FACTURE'")?;
    add_column_if_missing(conn, "factures", "etat", "TEXT DEFAULT 'BROUILLON'")?;
    add_column_if_missing(conn, "factures", "date_emission", "TEXT")?;
    add_column_if_missing(conn, "factures", "date_echeance", "TEXT")?;
    add_column_if_missing(conn, "factures", "remise_globale", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "factures", "total_ht", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "factures", "total_tva", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "factures", "total_ttc", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "factures", "montant_paye", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "factures", "solde_restant", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "factures", "notes_client", "TEXT")?;
    add_column_if_missing(conn, "factures", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "factures", "deleted_by", "INTEGER")?;
    add_column_if_missing(
        conn,
        "factures",
        "created_at",
        "TEXT DEFAULT CURRENT_TIMESTAMP",
    )?;

    add_column_if_missing(conn, "facture_lignes", "uuid", "TEXT")?;
    add_column_if_missing(conn, "facture_lignes", "facture_id", "INTEGER")?;
    add_column_if_missing(conn, "facture_lignes", "produit_id", "INTEGER")?;
    add_column_if_missing(conn, "facture_lignes", "description", "TEXT")?;
    add_column_if_missing(conn, "facture_lignes", "quantite", "REAL DEFAULT 1")?;
    add_column_if_missing(conn, "facture_lignes", "prix_unitaire_ht", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "facture_lignes", "remise", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "facture_lignes", "tva", "REAL DEFAULT 20")?;
    add_column_if_missing(conn, "facture_lignes", "total_ht", "REAL DEFAULT 0")?;

    add_column_if_missing(conn, "paiements", "uuid", "TEXT")?;
    add_column_if_missing(conn, "paiements", "numero_recu", "TEXT")?;
    add_column_if_missing(conn, "paiements", "facture_id", "INTEGER")?;
    add_column_if_missing(conn, "paiements", "montant", "REAL DEFAULT 0")?;
    add_column_if_missing(conn, "paiements", "mode", "TEXT")?;
    add_column_if_missing(conn, "paiements", "reference", "TEXT")?;
    add_column_if_missing(conn, "paiements", "date", "TEXT DEFAULT CURRENT_TIMESTAMP")?;
    add_column_if_missing(conn, "paiements", "notes", "TEXT")?;

    conn.execute(
        "UPDATE factures SET etat = 'BROUILLON' WHERE etat IS NULL OR TRIM(etat) = ''",
        [],
    )?;

    conn.execute(
        "UPDATE factures SET type = 'FACTURE' WHERE type IS NULL OR TRIM(type) = ''",
        [],
    )?;

    Ok(())
}

fn migrate_bons_reception_table(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS bons_reception (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            numero TEXT NOT NULL UNIQUE,
            bon_commande_id INTEGER,
            fournisseur_id INTEGER NOT NULL,
            date TEXT,
            statut TEXT DEFAULT 'BROUILLON',
            notes TEXT,
            deleted_at TEXT,
            deleted_by INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(bon_commande_id) REFERENCES bons_commande(id),
            FOREIGN KEY(fournisseur_id) REFERENCES fournisseurs(id)
        );

        CREATE TABLE IF NOT EXISTS bons_reception_lignes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uuid TEXT NOT NULL UNIQUE,
            bon_reception_id INTEGER NOT NULL,
            bon_commande_ligne_id INTEGER,
            produit_id INTEGER,
            depot_id INTEGER,
            description TEXT NOT NULL,
            quantite_attendue REAL DEFAULT 0,
            quantite_recue REAL DEFAULT 0,
            FOREIGN KEY(bon_reception_id) REFERENCES bons_reception(id),
            FOREIGN KEY(bon_commande_ligne_id) REFERENCES bons_commande_lignes(id),
            FOREIGN KEY(produit_id) REFERENCES produits(id),
            FOREIGN KEY(depot_id) REFERENCES depots(id)
        );

        CREATE INDEX IF NOT EXISTS idx_bons_reception_numero ON bons_reception(numero);
        CREATE INDEX IF NOT EXISTS idx_bons_reception_fournisseur ON bons_reception(fournisseur_id);
        CREATE INDEX IF NOT EXISTS idx_bons_reception_lignes_br ON bons_reception_lignes(bon_reception_id);
        ",
    )?;

    add_column_if_missing(conn, "bons_reception", "bon_commande_id", "INTEGER")?;
    add_column_if_missing(conn, "bons_reception", "fournisseur_id", "INTEGER")?;
    add_column_if_missing(conn, "bons_reception", "date", "TEXT")?;
    add_column_if_missing(
        conn,
        "bons_reception",
        "statut",
        "TEXT DEFAULT 'EN_ATTENTE'",
    )?;
    add_column_if_missing(conn, "bons_reception", "notes", "TEXT")?;
    add_column_if_missing(conn, "bons_reception", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "bons_reception", "deleted_by", "INTEGER")?;
    add_column_if_missing(
        conn,
        "bons_reception",
        "created_at",
        "TEXT DEFAULT CURRENT_TIMESTAMP",
    )?;

    add_column_if_missing(
        conn,
        "bons_reception_lignes",
        "bon_commande_ligne_id",
        "INTEGER",
    )?;
    add_column_if_missing(conn, "bons_reception_lignes", "produit_id", "INTEGER")?;
    add_column_if_missing(conn, "bons_reception_lignes", "depot_id", "INTEGER")?;
    add_column_if_missing(conn, "bons_reception_lignes", "description", "TEXT")?;
    add_column_if_missing(
        conn,
        "bons_reception_lignes",
        "quantite_attendue",
        "REAL DEFAULT 0",
    )?;
    add_column_if_missing(
        conn,
        "bons_reception_lignes",
        "quantite_recue",
        "REAL DEFAULT 0",
    )?;

    if column_exists(conn, "bons_reception_lignes", "quantite_commandee")? {
        conn.execute(
            "
            UPDATE bons_reception_lignes
            SET quantite_attendue = COALESCE(quantite_attendue, quantite_commandee, 0)
            ",
            [],
        )?;
    }

    Ok(())
}

fn migrate_fournisseurs_table(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "fournisseurs", "uuid", "TEXT")?;
    add_column_if_missing(conn, "fournisseurs", "email", "TEXT")?;
    add_column_if_missing(conn, "fournisseurs", "telephone", "TEXT")?;
    add_column_if_missing(conn, "fournisseurs", "adresse", "TEXT")?;
    add_column_if_missing(conn, "fournisseurs", "ville", "TEXT")?;
    add_column_if_missing(conn, "fournisseurs", "type", "TEXT DEFAULT 'PARTICULIER'")?;
    add_column_if_missing(conn, "fournisseurs", "ice", "TEXT")?;
    add_column_if_missing(conn, "fournisseurs", "rc", "TEXT")?;
    add_column_if_missing(conn, "fournisseurs", "delai_livraison", "INTEGER")?;
    add_column_if_missing(conn, "fournisseurs", "actif", "INTEGER DEFAULT 1")?;
    add_column_if_missing(conn, "fournisseurs", "deleted_at", "TEXT")?;
    add_column_if_missing(conn, "fournisseurs", "deleted_by", "INTEGER")?;
    add_column_if_missing(conn, "fournisseurs", "created_at", "TEXT")?;

    conn.execute(
        "UPDATE fournisseurs SET type = 'PARTICULIER' WHERE type IS NULL OR TRIM(type) = ''",
        [],
    )?;

    complete_reference_table(conn, "fournisseurs")
}

fn migrate_produit_fournisseurs_table(conn: &Connection) -> Result<()> {
    add_column_if_missing(conn, "produit_fournisseurs", "uuid", "TEXT")?;

    add_column_if_missing(
        conn,
        "produit_fournisseurs",
        "reference_fournisseur",
        "TEXT",
    )?;

    add_column_if_missing(conn, "produit_fournisseurs", "prix_achat", "REAL DEFAULT 0")?;

    add_column_if_missing(conn, "produit_fournisseurs", "delai_livraison", "INTEGER")?;

    add_column_if_missing(
        conn,
        "produit_fournisseurs",
        "is_default",
        "INTEGER DEFAULT 0",
    )?;

    add_column_if_missing(conn, "produit_fournisseurs", "actif", "INTEGER DEFAULT 1")?;

    add_column_if_missing(conn, "produit_fournisseurs", "deleted_at", "TEXT")?;

    add_column_if_missing(conn, "produit_fournisseurs", "deleted_by", "INTEGER")?;

    add_column_if_missing(conn, "produit_fournisseurs", "created_at", "TEXT")?;

    conn.execute(
        "
        UPDATE produit_fournisseurs
        SET uuid = lower(
            hex(randomblob(4)) || '-' ||
            hex(randomblob(2)) || '-4' ||
            substr(hex(randomblob(2)), 2) || '-' ||
            substr('89ab', abs(random()) % 4 + 1, 1) ||
            substr(hex(randomblob(2)), 2) || '-' ||
            hex(randomblob(6))
        )
        WHERE uuid IS NULL
           OR TRIM(uuid) = ''
        ",
        [],
    )?;

    conn.execute(
        "
        UPDATE produit_fournisseurs
        SET actif = 1
        WHERE actif IS NULL
        ",
        [],
    )?;

    conn.execute(
        "
        UPDATE produit_fournisseurs
        SET is_default = 0
        WHERE is_default IS NULL
        ",
        [],
    )?;

    conn.execute(
        "
        UPDATE produit_fournisseurs
        SET prix_achat = 0
        WHERE prix_achat IS NULL
        ",
        [],
    )?;

    conn.execute(
        "
        UPDATE produit_fournisseurs
        SET created_at = CURRENT_TIMESTAMP
        WHERE created_at IS NULL
           OR TRIM(created_at) = ''
        ",
        [],
    )?;

    /*
     * إلا كان المنتج عندو fournisseurs ولكن حتى واحد ما هو principal،
     * نخلي أول fournisseur هو principal.
     */
    conn.execute_batch(
        "
        UPDATE produit_fournisseurs
        SET is_default = 1
        WHERE id IN (
            SELECT MIN(pf2.id)
            FROM produit_fournisseurs pf2
            WHERE pf2.deleted_at IS NULL
            GROUP BY pf2.produit_id
        )
        AND produit_id NOT IN (
            SELECT produit_id
            FROM produit_fournisseurs
            WHERE is_default = 1
              AND deleted_at IS NULL
        );
        ",
    )?;

    conn.execute(
        "
        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_produit_fournisseurs_uuid_unique
        ON produit_fournisseurs(uuid)
        ",
        [],
    )?;

    conn.execute(
        "
        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_produit_fournisseurs_relation_unique
        ON produit_fournisseurs(
            produit_id,
            fournisseur_id
        )
        WHERE deleted_at IS NULL
        ",
        [],
    )?;

    conn.execute(
        "
        CREATE INDEX IF NOT EXISTS
        idx_produit_fournisseurs_produit
        ON produit_fournisseurs(produit_id)
        ",
        [],
    )?;

    conn.execute(
        "
        CREATE INDEX IF NOT EXISTS
        idx_produit_fournisseurs_fournisseur
        ON produit_fournisseurs(fournisseur_id)
        ",
        [],
    )?;

    Ok(())
}

fn complete_reference_table(conn: &Connection, table_name: &str) -> Result<()> {
    let allowed_tables = ["marques", "unites", "depots", "fournisseurs"];

    if !allowed_tables.contains(&table_name) {
        return Ok(());
    }

    let update_uuid = format!(
        "
        UPDATE {table_name}
        SET uuid = lower(
            hex(randomblob(4)) || '-' ||
            hex(randomblob(2)) || '-4' ||
            substr(hex(randomblob(2)), 2) || '-' ||
            substr('89ab', abs(random()) % 4 + 1, 1) ||
            substr(hex(randomblob(2)), 2) || '-' ||
            hex(randomblob(6))
        )
        WHERE uuid IS NULL
           OR TRIM(uuid) = ''
        "
    );

    conn.execute(&update_uuid, [])?;

    let update_active = format!(
        "
        UPDATE {table_name}
        SET actif = 1
        WHERE actif IS NULL
        "
    );

    conn.execute(&update_active, [])?;

    let update_created_at = format!(
        "
        UPDATE {table_name}
        SET created_at = CURRENT_TIMESTAMP
        WHERE created_at IS NULL
           OR TRIM(created_at) = ''
        "
    );

    conn.execute(&update_created_at, [])?;

    let index_name = format!("idx_{table_name}_uuid_unique");

    let create_index = format!(
        "
        CREATE UNIQUE INDEX IF NOT EXISTS
        {index_name}
        ON {table_name}(uuid)
        "
    );

    conn.execute(&create_index, [])?;

    Ok(())
}
