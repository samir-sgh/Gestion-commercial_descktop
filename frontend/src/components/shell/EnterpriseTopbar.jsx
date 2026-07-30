import { Link, useLocation } from 'react-router-dom';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bell, ChevronDown, Command, LogOut, Menu, MoonStar, Search, ShoppingCart, SunMedium, User, Building2 } from 'lucide-react';
import useAuthStore from '../../store/authStore';
import useSettingsStore from '../../store/settingsStore';
import useUIStore from '../../store/uiStore';
import { stockApi } from '../../api/produits';
import EnterpriseBreadcrumbs from './EnterpriseBreadcrumbs';
import { cn } from '../../lib/utils';

const tenants = ['Entreprise principale', 'Succursale Casablanca', 'Succursale Rabat'];

export default function EnterpriseTopbar() {
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const theme = useSettingsStore((state) => state.apparence.theme);
  const updateApparence = useSettingsStore((state) => state.updateApparence);
  const {
    setSidebarOpen,
    setCommandPaletteOpen,
    notifications,
    unreadCount,
    activeTenant,
    setActiveTenant,
  } = useUIStore();
  const notificationsRef = useRef(null);
  const tenantRef = useRef(null);
  const profileRef = useRef(null);
  const [stockAlerts, setStockAlerts] = useState([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [tenantSwitcherOpen, setTenantSwitcherOpen] = useState(false);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const handleOutside = (event) => {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target)) setNotificationsOpen(false);
      if (tenantRef.current && !tenantRef.current.contains(event.target)) setTenantSwitcherOpen(false);
      if (profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const loadStockAlerts = async () => {
      try {
        const res = await stockApi.getAlertes();
        setStockAlerts(res?.data || []);
      } catch {
        setStockAlerts([]);
      }
    };

    loadStockAlerts();
  }, [location.pathname]);

  const themeLabel = theme === 'dark' ? 'Sombre' : 'Clair';
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/95 dark:bg-slate-950/90 backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between gap-4 px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900">
            <Menu size={20} />
          </button>
          <div className="hidden xl:block min-w-0">
            <EnterpriseBreadcrumbs />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="hidden md:flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Search size={16} />
            <span>Rechercher</span>
            <span className="ml-3 hidden lg:inline-flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 px-2 py-1 text-[11px] text-slate-500">
              <Command size={12} /> K
            </span>
          </button>

          <Link
            to="/caisse"
            className="flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 px-3 py-2 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-white transition-colors"
          >
            <ShoppingCart size={16} />
            <span className="hidden sm:inline">Caisse</span>
          </Link>

          <div className="relative" ref={tenantRef}>
            <button
              onClick={() => setTenantSwitcherOpen(!tenantSwitcherOpen)}
              className="flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Building2 size={16} className="text-slate-500" />
              <span className="hidden sm:inline max-w-[140px] truncate">{activeTenant}</span>
              <ChevronDown size={14} className="text-slate-400" />
            </button>
            {tenantSwitcherOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-xl overflow-hidden">
                {tenants.map((tenant) => (
                  <button
                    key={tenant}
                    onClick={() => setActiveTenant(tenant)}
                    className={cn(
                      'flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-900',
                      activeTenant === tenant && 'bg-slate-50 dark:bg-slate-900 font-medium'
                    )}
                  >
                    <span>{tenant}</span>
                    {activeTenant === tenant && <span className="text-xs text-emerald-600">Actif</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => updateApparence({ theme: theme === 'dark' ? 'light' : 'dark' })}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800"
            title={`Mode ${themeLabel}`}
          >
            {theme === 'dark' ? <SunMedium size={18} /> : <MoonStar size={18} />}
          </button>

          <div className="relative" ref={notificationsRef}>
            <button
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Bell size={18} />
              {(unreadCount > 0 || stockAlerts.length > 0) && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {Math.min(99, unreadCount + stockAlerts.length)}
                </span>
              )}
            </button>
            {notificationsOpen && (
              <div className="absolute right-0 mt-2 w-96 max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-2xl">
                <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Centre de notifications</p>
                  <p className="text-xs text-slate-500">Alertes stock et événements récents</p>
                </div>
                <div className="max-h-80 overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800">
                  {stockAlerts.length === 0 && notifications.length === 0 ? (
                    <div className="px-4 py-6 text-sm text-slate-500">Aucune notification.</div>
                  ) : null}
                  {stockAlerts.slice(0, 5).map((item) => (
                    <div key={item.id} className="px-4 py-3">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">Stock bas: {item.nom}</p>
                      <p className="text-xs text-slate-500">Disponible {item.disponible} / seuil {item.seuil_min}</p>
                    </div>
                  ))}
                </div>
                <Link to="/notifications" onClick={() => setNotificationsOpen(false)} className="block bg-slate-50 dark:bg-slate-900 px-4 py-3 text-center text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">
                  Ouvrir le centre
                </Link>
              </div>
            )}
          </div>

          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <div className="hidden sm:block text-right leading-tight">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{user?.prenom} {user?.nom}</p>
                <p className="text-xs text-slate-500">{user?.role}</p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white dark:bg-white dark:text-slate-900">
                {user?.prenom?.[0]}{user?.nom?.[0]}
              </div>
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-2xl">
                <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{user?.prenom} {user?.nom}</p>
                  <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                </div>
                <Link to="/profil" className="flex items-center gap-2 px-4 py-3 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900">
                  <User size={16} /> Mon profil
                </Link>
                <button
                  onClick={async () => {
                    setProfileOpen(false);
                    await logout();
                  }}
                  className="flex w-full items-center gap-2 px-4 py-3 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <LogOut size={16} /> Déconnexion
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="xl:hidden border-t border-slate-200/80 dark:border-slate-800/80 px-4 py-3">
        <EnterpriseBreadcrumbs />
      </div>
    </header>
  );
}
