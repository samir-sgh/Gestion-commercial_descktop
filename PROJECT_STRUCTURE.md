# Project Structure - Gestion Commerciale Desktop

This document reflects the current repository contents.

## Overview

The project is a desktop application built with:
- `frontend/`: React + Vite + Tailwind CSS
- `frontend/src-tauri/`: Tauri v2 + Rust backend

## Repository Layout

```text
GC_Descktop/
├── PROJECT_STRUCTURE.md
├── README.md
├── gestion_commerciale_etat_et_plan_complet.md
└── frontend/
    ├── package.json
    ├── package-lock.json
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── refactor_currency.js
    ├── dist/
    ├── node_modules/
    ├── src/
    │   ├── App.jsx
    │   ├── main.jsx
    │   ├── index.css
    │   ├── api/
    │   ├── components/
    │   │   ├── layout/
    │   │   ├── shared/
    │   │   ├── factures/
    │   │   └── users/
    │   ├── constants/
    │   ├── lib/
    │   ├── pages/
    │   ├── store/
    │   └── utils/
    └── src-tauri/
        ├── Cargo.toml
        ├── Cargo.lock
        ├── build.rs
        ├── tauri.conf.json
        └── src/
            ├── app/
            ├── commands/
            ├── db/
            ├── models/
            ├── repositories/
            ├── services/
            ├── utils/
            ├── validators/
            ├── lib.rs
            └── main.rs
```

## Frontend Structure

### `src/api`
API wrappers for Tauri commands, including:
- `auth.js`
- `clients.js`
- `crm.js`
- `dashboard.js`
- `devis.js`
- `factures.js`
- `finance.js`
- `fournisseurs.js`
- `maintenance.js`
- `notifications.js`
- `parametres.js`
- `permissions.js`
- `produits.js`
- `production.js`
- `qualite.js`
- `rapports.js`
- `referentiel.js`
- `security.js`
- `tiers.js`
- `users.js`
- `ventes.js`
- `caisse.js`
- `depots.js`
- `bonsCommande.js`
- `bonsReception.js`
- `achats.js`

### `src/components`
Reusable UI organized as:
- `layout/`
- `shared/`
- `factures/`
- `users/`

### `src/pages`
Main application views currently present in the project include:
- Authentication and user pages: `LoginPage`, `ProfilPage`, `ForbiddenPage`, `NotFoundPage`, `UtilisateursPage`, `ParametresPage`
- Sales and CRM: `DashboardPage`, `ClientsPage`, `ClientFormPage`, `ClientDetailPage`, `CrmPage`, `DevisPage`, `DevisFormPage`, `DevisDetailPage`, `FacturesPage`, `FactureFormPage`, `FactureDetailPage`
- Stock and inventory: `StockPage`, `DepotsPage`, `EmplacementsPage`, `InventairePage`, `LotsSeriesPage`, `PickingPage`
- Purchasing and suppliers: `FournisseursPage`, `FournisseurFormPage`, `FournisseurEditPage`, `FournisseurDetailPage`, `BonsCommandePage`, `BonCommandeFormPage`, `BonCommandeDetailPage`, `BonsReceptionPage`, `BonReceptionFormPage`, `BonReceptionDetailPage`
- Operations and analysis: `CaissePage`, `RapportsPage`, `FinancePage`, `ProductionPage`, `MaintenancePage`, `QualitePage`, `NotificationsPage`, `AuditSecurityPage`

### `src/store`
Zustand stores currently used:
- `authStore.js`
- `settingsStore.js`
- `sessionStore.js`
- `uiStore.js`
- `userStore.js`

## Tauri Structure

### `src-tauri/src/commands`
Registered command modules:
- `auth`
- `bons_commande`
- `bons_reception`
- `caisse`
- `clients`
- `crm`
- `dashboard`
- `devis`
- `factures`
- `finance`
- `fournisseurs`
- `maintenance`
- `notifications`
- `parametres`
- `permissions`
- `production`
- `produits`
- `qualite`
- `rapports`
- `referentiel`
- `security`
- `stock`
- `users`

### `src-tauri/src/db`
Database setup and schema files:
- `connection.rs`
- `migrations.rs`
- `schema.rs`
- `seed.rs`

### Other Rust modules
- `app/`: application state, config, and errors
- `models/`: Rust models
- `repositories/`: SQL/data access layer
- `services/`: business logic helpers
- `utils/`: shared Rust utilities
- `validators/`: input validation
