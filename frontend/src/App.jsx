import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useLayoutEffect } from 'react';
import useAuthStore from './store/authStore';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import ProtectedRoute from './components/shared/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import useSettingsStore from './store/settingsStore';

// Pages
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import NotFoundPage from './pages/NotFoundPage';
import ForbiddenPage from './pages/ForbiddenPage';
import CaissePage from './pages/CaissePage';
import ClientsPage from './pages/ClientsPage';
import ClientFormPage from './pages/ClientFormPage';
import ClientDetailPage from './pages/ClientDetailPage';
import CrmPage from './pages/CrmPage';
import ProduitsPage from './pages/ProduitsPage';
import ProduitDetailPage from './pages/ProduitDetailPage';
import ProduitFormPage from './pages/ProduitFormPage';
import StockPage from './pages/StockPage';
import DepotsPage from './pages/DepotsPage';
import InventairePage from './pages/InventairePage';
import EmplacementsPage from './pages/EmplacementsPage';
import LotsSeriesPage from './pages/LotsSeriesPage';
import PickingPage from './pages/PickingPage';
import DevisPage from './pages/DevisPage';
import DevisFormPage from './pages/DevisFormPage';
import DevisDetailPage from './pages/DevisDetailPage';
import FacturesPage from './pages/FacturesPage';
import FactureFormPage from './pages/FactureFormPage';
import FactureDetailPage from './pages/FactureDetailPage';

// Sprint 6
import FournisseursPage from './pages/FournisseursPage';
import FournisseurFormPage from './pages/FournisseurFormPage';
import FournisseurEditPage from './pages/FournisseurEditPage';
import FournisseurDetailPage from './pages/FournisseurDetailPage';
import BonsCommandePage from './pages/BonsCommandePage';
import BonCommandeFormPage from './pages/BonCommandeFormPage';
import BonCommandeDetailPage from './pages/BonCommandeDetailPage';
import BonsReceptionPage from './pages/BonsReceptionPage';
import BonReceptionFormPage from './pages/BonReceptionFormPage';
import BonReceptionDetailPage from './pages/BonReceptionDetailPage';

// Sprint 7
import RapportsPage from './pages/RapportsPage';
import FinancePage from './pages/FinancePage';
import ProductionPage from './pages/ProductionPage';
import MaintenancePage from './pages/MaintenancePage';
import QualitePage from './pages/QualitePage';
import NotificationsPage from './pages/NotificationsPage';
import AuditSecurityPage from './pages/AuditSecurityPage';
import PrintDesignerPage from './pages/PrintDesignerPage';

// Settings & Users
import ParametresPage from './pages/ParametresPage';
import UtilisateursPage from './pages/UtilisateursPage';
import ProfilPage from './pages/ProfilPage';

// Placeholder component for modules not yet built
function ComingSoon({ title }) {
  return (
    <div className="flex flex-col items-center justify-center py-24">
      <div className="w-16 h-16 bg-accent-50 rounded-2xl flex items-center justify-center mb-4">
        <span className="text-2xl">🚧</span>
      </div>
      <h2 className="text-xl font-bold text-gray-900 mb-2">{title}</h2>
      <p className="text-gray-500 text-sm">Ce module sera disponible prochainement</p>
    </div>
  );
}

export default function App() {
  const { fetchCurrentUser } = useAuthStore();
  const theme = useSettingsStore((state) => state.apparence.theme);
  const compact_mode = useSettingsStore((state) => state.apparence.compact_mode);

  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    document.body.classList.toggle('dark', theme === 'dark');

    root.classList.toggle('compact-mode', compact_mode);
  }, [theme, compact_mode]);

  return (
    <ErrorBoundary>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/403" element={<ForbiddenPage />} />

        {/* Protected routes */}
        <Route
          path="/caisse"
          element={
            <ProtectedRoute roles={['ADMIN', 'GESTIONNAIRE_COMMERCIAL', 'VENDEUR']} permission="caisse">
              <CaissePage />
            </ProtectedRoute>
          }
        />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<ProtectedRoute permission="dashboard"><DashboardPage /></ProtectedRoute>} />

          {/* Clients */}
          <Route path="/clients" element={<ProtectedRoute permission="clients"><ClientsPage /></ProtectedRoute>} />
          <Route path="/clients/new" element={<ProtectedRoute permission="clients"><ClientFormPage /></ProtectedRoute>} />
          <Route path="/clients/:id/edit" element={<ProtectedRoute permission="clients"><ClientFormPage /></ProtectedRoute>} />
          <Route path="/clients/:id" element={<ProtectedRoute permission="clients"><ClientDetailPage /></ProtectedRoute>} />
          <Route path="/crm" element={<ProtectedRoute permission="crm"><CrmPage /></ProtectedRoute>} />

          {/* Produits */}
          <Route path="/produits" element={<ProtectedRoute permission="produits"><ProduitsPage /></ProtectedRoute>} />
          <Route path="/produits/new" element={<ProtectedRoute permission="produits"><ProduitFormPage /></ProtectedRoute>} />
          <Route path="/produits/:id/edit" element={<ProtectedRoute permission="produits"><ProduitFormPage /></ProtectedRoute>} />

          {/* Devis Module */}
          <Route path="/devis" element={<ProtectedRoute permission="devis"><DevisPage /></ProtectedRoute>} />
          <Route path="/devis/new" element={<ProtectedRoute permission="devis"><DevisFormPage /></ProtectedRoute>} />
          <Route path="/devis/:id" element={<ProtectedRoute permission="devis"><DevisDetailPage /></ProtectedRoute>} />

          {/* Factures */}
          <Route path="/factures" element={<ProtectedRoute permission="factures"><FacturesPage /></ProtectedRoute>} />
          <Route path="/factures/new" element={<ProtectedRoute permission="factures"><FactureFormPage /></ProtectedRoute>} />
          <Route path="/factures/:id" element={<ProtectedRoute permission="factures"><FactureDetailPage /></ProtectedRoute>} />

          {/* Stock */}
          <Route path="/stock" element={<ProtectedRoute permission="stock"><StockPage /></ProtectedRoute>} />
          <Route path="/depots" element={<ProtectedRoute permission="stock"><DepotsPage /></ProtectedRoute>} />
          <Route path="/emplacements" element={<ProtectedRoute permission="stock"><EmplacementsPage /></ProtectedRoute>} />
          <Route path="/lots-series" element={<ProtectedRoute permission="stock"><LotsSeriesPage /></ProtectedRoute>} />
          <Route path="/picking" element={<ProtectedRoute permission="stock"><PickingPage /></ProtectedRoute>} />
          <Route path="/inventaire" element={<ProtectedRoute permission="stock"><InventairePage /></ProtectedRoute>} />

          {/* Fournisseurs & Achats (Sprint 6) */}
          <Route path="/fournisseurs" element={<ProtectedRoute permission="achats"><FournisseursPage /></ProtectedRoute>} />
          <Route path="/fournisseurs/new" element={<ProtectedRoute permission="achats"><FournisseurFormPage /></ProtectedRoute>} />
          <Route path="/fournisseurs/:id/edit" element={<ProtectedRoute permission="achats"><FournisseurEditPage /></ProtectedRoute>} />
          <Route path="/fournisseurs/:id" element={<ProtectedRoute permission="achats"><FournisseurDetailPage /></ProtectedRoute>} />
          
          <Route path="/bons-commande" element={<ProtectedRoute permission="achats"><BonsCommandePage /></ProtectedRoute>} />
          <Route path="/bons-commande/new" element={<ProtectedRoute permission="achats"><BonCommandeFormPage /></ProtectedRoute>} />
          <Route path="/bons-commande/:id" element={<ProtectedRoute permission="achats"><BonCommandeDetailPage /></ProtectedRoute>} />

          <Route path="/receptions" element={<ProtectedRoute permission="achats"><BonsReceptionPage /></ProtectedRoute>} />
          <Route path="/receptions/new" element={<ProtectedRoute permission="achats"><BonReceptionFormPage /></ProtectedRoute>} />
          <Route path="/receptions/:id" element={<ProtectedRoute permission="achats"><BonReceptionDetailPage /></ProtectedRoute>} />
          
          <Route path="/rapports" element={<ProtectedRoute permission="rapports"><RapportsPage /></ProtectedRoute>} />
          <Route path="/finance" element={<ProtectedRoute permission="rapports"><FinancePage /></ProtectedRoute>} />
          <Route path="/production" element={<ProtectedRoute permission="stock"><ProductionPage /></ProtectedRoute>} />
          <Route path="/maintenance" element={<ProtectedRoute permission="stock"><MaintenancePage /></ProtectedRoute>} />
          <Route path="/qualite" element={<ProtectedRoute permission="stock"><QualitePage /></ProtectedRoute>} />
          <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
          <Route path="/audit-securite" element={<ProtectedRoute roles={['ADMIN']} permission="parametres"><AuditSecurityPage /></ProtectedRoute>} />
          
          {/* Placeholders for remaining modules */}
          <Route path="/produits/:id" element={<ProtectedRoute permission="produits"><ProduitDetailPage /></ProtectedRoute>} />
          <Route path="/factures/:id/edit" element={<ProtectedRoute permission="factures"><ComingSoon title="Édition Facture" /></ProtectedRoute>} />
          <Route path="/devis/:id/edit" element={<ProtectedRoute permission="devis"><ComingSoon title="Édition Devis" /></ProtectedRoute>} />
          {/* Admin */}
          <Route
            path="/parametres"
            element={
              <ProtectedRoute roles={['ADMIN']} permission="parametres">
                <ParametresPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/utilisateurs"
            element={
              <ProtectedRoute roles={['ADMIN']} permission="utilisateurs">
                <UtilisateursPage />
              </ProtectedRoute>
            }
          />

          {/* Profile */}
          <Route path="/profil" element={<ProfilPage />} />
        </Route>

        <Route
          path="/parametres/impression"
          element={
            <ProtectedRoute roles={['ADMIN']} permission="parametres">
              <PrintDesignerPage />
            </ProtectedRoute>
          }
        />

        {/* Redirects */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </ErrorBoundary>
  );
}
