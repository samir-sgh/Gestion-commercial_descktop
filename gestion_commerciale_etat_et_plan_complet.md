# Gestion Commerciale Desktop - Etat du projet

Ce document resume l etat actuel du depot tel qu il existe dans le workspace.

## 1. Vue generale

Le projet est une application desktop de gestion commerciale construite avec:
- `frontend/`: React + Vite + Tailwind CSS
- `frontend/src-tauri/`: Tauri v2 + Rust

L application utilise une base locale SQLite cote Rust et des appels Tauri entre le front et le backend.

## 2. Stack presente dans le projet

- React 18
- React Router
- Zustand
- Lucide React
- React Hot Toast
- Vite
- Tauri v2
- Rust
- SQLite via `rusqlite`

## 3. Structure observable

### Frontend

Le dossier `frontend/src` contient:
- `App.jsx`
- `main.jsx`
- `index.css`
- `api/`
- `components/`
- `constants/`
- `lib/`
- `pages/`
- `store/`
- `utils/`

### Tauri

Le dossier `frontend/src-tauri/src` contient:
- `app/`
- `commands/`
- `db/`
- `models/`
- `repositories/`
- `services/`
- `utils/`
- `validators/`
- `lib.rs`
- `main.rs`

## 4. Pages presentes dans le projet

Les pages actuellement presentes dans `frontend/src/pages` sont:
- `LoginPage`
- `DashboardPage`
- `NotFoundPage`
- `ForbiddenPage`
- `CaissePage`
- `ClientsPage`
- `ClientFormPage`
- `ClientDetailPage`
- `CrmPage`
- `ProduitsPage`
- `ProduitFormPage`
- `ProduitDetailPage`
- `StockPage`
- `DepotsPage`
- `InventairePage`
- `EmplacementsPage`
- `LotsSeriesPage`
- `PickingPage`
- `DevisPage`
- `DevisFormPage`
- `DevisDetailPage`
- `FacturesPage`
- `FactureFormPage`
- `FactureDetailPage`
- `FournisseursPage`
- `FournisseurFormPage`
- `FournisseurEditPage`
- `FournisseurDetailPage`
- `BonsCommandePage`
- `BonCommandeFormPage`
- `BonCommandeDetailPage`
- `BonsReceptionPage`
- `BonReceptionFormPage`
- `BonReceptionDetailPage`
- `RapportsPage`
- `FinancePage`
- `ProductionPage`
- `MaintenancePage`
- `QualitePage`
- `NotificationsPage`
- `AuditSecurityPage`
- `ParametresPage`
- `UtilisateursPage`
- `ProfilPage`

## 5. Stores presentes

Les stores Zustand actuels sont:
- `authStore.js`
- `settingsStore.js`
- `sessionStore.js`
- `uiStore.js`
- `userStore.js`

## 6. API frontend

Les wrappers API presentes dans `frontend/src/api` incluent notamment:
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
- `users.js`
- `ventes.js`
- `caisse.js`
- `depots.js`
- `bonsCommande.js`
- `bonsReception.js`
- `achats.js`
- `tiers.js`

## 7. Commandes Rust/Tauri

Les modules commandes declares dans `frontend/src-tauri/src/commands/mod.rs` sont:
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

## 8. Donnees et base locale

Le backend Rust contient:
- `db/connection.rs`
- `db/migrations.rs`
- `db/schema.rs`
- `db/seed.rs`

Les couches metier et d acces aux donnees sont organisees en:
- `repositories/`
- `services/`
- `models/`
- `validators/`

## 9. Fichiers techniques importants

- `frontend/package.json`
- `frontend/vite.config.js`
- `frontend/src/App.jsx`
- `frontend/src-tauri/Cargo.toml`
- `frontend/src-tauri/tauri.conf.json`
- `frontend/src-tauri/src/lib.rs`
