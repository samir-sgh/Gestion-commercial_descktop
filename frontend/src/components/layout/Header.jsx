import { useLocation, Link } from 'react-router-dom';
import {
  Menu,
  Bell,
  Search,
  LogOut,
  User,
  ChevronRight,
  ShoppingCart,
  MoonStar,
  SunMedium,
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import useAuthStore from '../../store/authStore';
import useUIStore from '../../store/uiStore';
import useSettingsStore from '../../store/settingsStore';
import { stockApi } from '../../api/produits';
import { cn } from '../../lib/utils';


const clientName = sessionStorage.getItem("currentClientName");

// Breadcrumb labels mapping
const breadcrumbLabels = {
  dashboard: 'Dashboard',
  caisse: 'Caisse',
  clients: 'Clients',
  produits: 'Produits',
  devis: 'Devis',
  factures: 'Factures',
  stock: 'Stock',
  depots: 'Dépôts',
  emplacements: 'Emplacements',
  'lots-series': 'Lots / séries',
  picking: 'Picking',
  inventaire: 'Inventaire physique',
  fournisseurs: 'Fournisseurs',
  achats: 'Achats',
  'bons-commande': 'Bons de commande',
  receptions: 'Bons de réceptions',
  rapports: 'Rapports',
  parametres: 'Paramètres',
  utilisateurs: 'Utilisateurs',
  new: 'Nouveau',
  edit: 'Modifier',
};

export default function Header() {
  // const { user, logout } = useAuthStore();
  const { user: authUser, logout } = useAuthStore();
  const { setSidebarOpen, unreadCount } = useUIStore();
  const theme = useSettingsStore((state) => state.apparence.theme);
  const updateApparence = useSettingsStore((state) => state.updateApparence);
  const location = useLocation();
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [stockAlerts, setStockAlerts] = useState([]);
  const profileRef = useRef(null);
  const notificationsRef = useRef(null);

  // Close profile dropdown on click outside
  useEffect(() => {
    const handler = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const loadStockAlerts = async () => {
      try {
        const res = await stockApi.getAlertes();
        setStockAlerts(res?.data || []);
      } catch (error) {
        setStockAlerts([]);
      }
    };

    loadStockAlerts();
  }, [location.pathname]);

  // Build breadcrumbs
  const pathSegments = location.pathname.split('/').filter(Boolean);
  const breadcrumbs = pathSegments.map((segment, index) => {
    const path = '/' + pathSegments.slice(0, index + 1).join('/');
    // const label = breadcrumbLabels[segment] || segment;
    const isId = /^\d+$/.test(segment);

    const label = isId
      ? clientName || "Détail"
      : breadcrumbLabels[segment] || segment;
    const isLast = index === pathSegments.length - 1;
    return { label, path, isLast };
  });

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
  };

  return (
    <header className="sticky top-0 z-30 bg-slate-50/95 dark:bg-slate-950/90 border-b border-slate-200/80 dark:border-slate-800/80 backdrop-blur-xl">
      <div className="flex items-center justify-between h-16 px-4 lg:px-6">
        {/* Left: Hamburger + Breadcrumbs */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg hover:bg-gray-100 text-gray-600"
          >
            <Menu size={20} />
          </button>

          {/* Breadcrumbs */}
          <nav className="hidden sm:flex items-center gap-1.5 text-sm">
            {breadcrumbs.map((crumb, i) => (
              <div key={crumb.path} className="flex items-center gap-1.5">
                {i > 0 && <ChevronRight size={14} className="text-gray-400" />}
                {crumb.isLast ? (
                  <span className="font-medium text-gray-900">{crumb.label}</span>
                ) : (
                  <Link
                    to={crumb.path}
                    className="text-gray-500 hover:text-accent-600 transition-colors"
                  >
                    {crumb.label}
                  </Link>
                )}
              </div>
            ))}
          </nav>
        </div>

        {/* Right: Search + Notifications + Caisse + Profile */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => updateApparence({ theme: theme === 'dark' ? 'light' : 'dark' })}
            className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            title={`Mode ${theme === 'dark' ? 'Sombre' : 'Clair'}`}
          >
            {theme === 'dark' ? <SunMedium size={18} /> : <MoonStar size={18} />}
          </button>

          {/* Caisse (POS) Button */}
          <Link
            to="/caisse"
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-accent-500 text-white hover:bg-accent-600 transition-colors font-semibold shadow-sm"
          >
            <ShoppingCart size={18} />
            <span className="hidden sm:inline">Caisse</span>
          </Link>

          {/* Search */}
          <button className="p-2.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors">
            <Search size={20} />
          </button>

          {/* Notifications */}
          <div className="relative" ref={notificationsRef}>
            <button
              onClick={() => setNotificationsOpen((prev) => !prev)}
              className="relative p-2.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"
            >
              <Bell size={20} />
              {stockAlerts.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-danger-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center animate-pulse-subtle">
                  {stockAlerts.length > 9 ? '9+' : stockAlerts.length}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden animate-fade-in">
                <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-gray-900">Notifications</p>
                    <p className="text-xs text-gray-500">Alertes stock bas</p>
                  </div>
                  {stockAlerts.length > 0 && <span className="badge badge-danger">{stockAlerts.length}</span>}
                </div>

                {stockAlerts.length === 0 ? (
                  <div className="p-5 text-sm text-gray-500 text-center">Aucune alerte stock.</div>
                ) : (
                  <div className="max-h-80 overflow-y-auto custom-scrollbar divide-y divide-gray-100">
                    {stockAlerts.slice(0, 8).map((item) => (
                      <Link
                        key={item.id}
                        to="/stock?alertes=1"
                        onClick={() => setNotificationsOpen(false)}
                        className="block p-4 hover:bg-danger-50/50 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-gray-900 truncate">{item.nom}</p>
                            <p className="text-xs text-gray-500 truncate">{item.reference || 'Sans référence'}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-bold text-danger-700">{item.disponible}</p>
                            <p className="text-[11px] text-gray-400">min {item.seuil_min}</p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}

                <Link
                  to="/stock?alertes=1"
                  onClick={() => setNotificationsOpen(false)}
                  className="block px-4 py-3 bg-gray-50 text-center text-sm font-semibold text-primary-700 hover:bg-gray-100"
                >
                  Voir toutes les alertes
                </Link>
              </div>
            )}
          </div>

          {/* Profile dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex items-center gap-2.5 pl-3 pr-1 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <div className="hidden sm:block text-right">
                <p className="text-sm font-medium text-gray-800">
                  {authUser?.prenom} {authUser?.nom}
                </p>
                <p className="text-xs text-gray-500">{authUser?.role}</p>
              </div>
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-accent-500 to-primary-500 flex items-center justify-center text-white font-semibold text-sm">
                {authUser?.prenom?.[0]}{authUser?.nom?.[0]}
              </div>
            </button>

            {/* Dropdown menu */}
            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-gray-200 shadow-lg py-2 animate-fade-in">
                <div className="px-4 py-2 border-b border-gray-100">
                  <p className="text-sm font-medium text-gray-900">
                    {authUser?.prenom} {authUser?.nom}
                  </p>
                  <p className="text-xs text-gray-500 truncate">{authUser?.email}</p>
                </div>
                <Link
                  to="/profil"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <User size={16} />
                  Mon profil
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 w-full px-4 py-2.5 text-sm text-danger-600 hover:bg-danger-50 transition-colors"
                >
                  <LogOut size={16} />
                  Déconnexion
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
