import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UsersRound,
  FileText,
  Receipt,
  Package,
  ClipboardList,
  MapPinned,
  Boxes,
  ClipboardCheck,
  Warehouse,
  Truck,
  BarChart3,
  Landmark,
  Factory,
  Wrench,
  ShieldCheck,
  Shield,
  Bell,
  Settings,
  UserCog,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import useAuthStore from '../../store/authStore';
import useUIStore from '../../store/uiStore';
import { cn } from '../../lib/utils';

const sections = [
  {
    title: 'Core',
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard', permission: 'dashboard' },
      { label: 'Clients', icon: Users, path: '/clients', permission: 'clients' },
      { label: 'CRM', icon: UsersRound, path: '/crm', permission: 'crm' },
    ],
  },
  {
    title: 'Sales',
    items: [
      { label: 'Devis', icon: FileText, path: '/devis', permission: 'devis' },
      { label: 'Factures', icon: Receipt, path: '/factures', permission: 'factures' },
    ],
  },
  {
    title: 'Inventory',
    items: [
      { label: 'Produits', icon: Package, path: '/produits', permission: 'produits' },
      { label: 'Stock', icon: Warehouse, path: '/stock', permission: 'stock' },
      { label: 'Dépôts', icon: Package, path: '/depots', permission: 'stock' },
      { label: 'Emplacements', icon: MapPinned, path: '/emplacements', permission: 'stock' },
      { label: 'Lots / séries', icon: Boxes, path: '/lots-series', permission: 'stock' },
      { label: 'Picking', icon: ClipboardCheck, path: '/picking', permission: 'stock' },
      { label: 'Inventaire', icon: ClipboardList, path: '/inventaire', permission: 'stock' },
    ],
  },
  {
    title: 'Logistics',
    items: [
      { label: 'Fournisseurs', icon: Truck, path: '/fournisseurs', permission: 'achats' },
      { label: 'Bons commande', icon: ShoppingCart, path: '/bons-commande', permission: 'achats' },
      { label: 'Réceptions', icon: Package, path: '/receptions', permission: 'achats' },
    ],
  },
  {
    title: 'Finance',
    items: [
      { label: 'Rapports', icon: BarChart3, path: '/rapports', permission: 'rapports' },
      { label: 'Finance', icon: Landmark, path: '/finance', permission: 'finance' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Production', icon: Factory, path: '/production', permission: 'production' },
      { label: 'Maintenance', icon: Wrench, path: '/maintenance', permission: 'maintenance' },
      { label: 'Qualité', icon: ShieldCheck, path: '/qualite', permission: 'quality' },
      { label: 'Notifications', icon: Bell, path: '/notifications', permission: 'notifications' },
      { label: 'Audit sécurité', icon: Shield, path: '/audit-securite', permission: 'security.audit' },
    ],
  },
  {
    title: 'Settings',
    items: [
      { label: 'Paramètres', icon: Settings, path: '/parametres', permission: 'parametres' },
      { label: 'Utilisateurs', icon: UserCog, path: '/utilisateurs', permission: 'utilisateurs' },
    ],
  },
];

function SidebarLink({ item, collapsed }) {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const hasChildren = item.children?.length > 0;
  const active = hasChildren
    ? item.children.some((child) => location.pathname.startsWith(child.path))
    : location.pathname.startsWith(item.path);
  const Icon = item.icon;

  if (hasChildren) {
    return (
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className={cn('w-full sidebar-link', active && 'sidebar-link-active')}
        >
          <Icon size={18} />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">{item.label}</span>
              <ChevronDown size={14} className={cn('transition-transform', open && 'rotate-180')} />
            </>
          )}
        </button>
        {open && !collapsed && (
          <div className="ml-8 space-y-1">
            {item.children.map((child) => {
              const ChildIcon = child.icon || item.icon;
              return (
                <NavLink key={child.path} to={child.path} className={({ isActive: isChildActive }) => cn('sidebar-link text-sm py-2', isChildActive && 'sidebar-link-active')}>
                  <ChildIcon size={16} />
                  <span>{child.label}</span>
                </NavLink>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <NavLink
      to={item.path}
      title={collapsed ? item.label : undefined}
      className={({ isActive: isLinkActive }) => cn(isLinkActive ? 'sidebar-link-active' : 'sidebar-link')}
    >
      <Icon size={18} />
      {!collapsed && <span>{item.label}</span>}
    </NavLink>
  );
}

export default function EnterpriseSidebar() {
  const { user, hasAnyRole, hasPermission } = useAuthStore();
  const { sidebarOpen, setSidebarOpen, sidebarCollapsed, toggleSidebarCollapsed } = useUIStore();

  const canShow = (item) => {
    if (item.roles && !hasAnyRole(...item.roles)) return false;
    if (item.permission && !hasPermission(item.permission)) return false;
    return true;
  };

  const visibleSections = useMemo(
    () =>
      sections
        .map((section) => ({
          ...section,
          items: section.items.filter(canShow),
        }))
        .filter((section) => section.items.length > 0),
    [user, hasAnyRole, hasPermission]
  );

  return (
    <>
      {sidebarOpen && <div className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden" onClick={() => setSidebarOpen(false)} />}
      <aside
        className={cn(
          'fixed left-0 top-0 z-50 flex h-screen flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 shadow-2xl transition-all duration-300 lg:relative lg:translate-x-0',
          sidebarCollapsed ? 'w-[78px]' : 'w-[284px]',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <div className={cn('flex items-center gap-3', sidebarCollapsed && 'justify-center w-full')}>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-primary-950 text-white shadow-lg shadow-slate-900/30">
              <Sparkles size={20} />
            </div>
            {!sidebarCollapsed && (
              <div>
                <p className="text-sm font-semibold leading-tight">OmniGest</p>
                <p className="text-xs text-slate-400">Enterprise edition</p>
              </div>
            )}
          </div>
          <button className="lg:hidden text-slate-400 hover:text-white" onClick={() => setSidebarOpen(false)}>
            <X size={20} />
          </button>
        </div>

        {!sidebarCollapsed && (
          <div className="border-b border-white/10 px-4 py-3 text-xs text-slate-400">
            <p className="uppercase tracking-[0.2em]">Tenant</p>
            <p className="mt-1 font-medium text-slate-100">{user?.societe || 'Entreprise principale'}</p>
          </div>
        )}

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 custom-scrollbar">
          {visibleSections.map((section) => (
            <div key={section.title} className="space-y-2">
              {!sidebarCollapsed && <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">{section.title}</p>}
              <div className="space-y-1">
                {section.items.map((item) => (
                  <SidebarLink key={item.path} item={item} collapsed={sidebarCollapsed} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          {!sidebarCollapsed && user && (
            <div className="rounded-2xl bg-white/5 p-3">
              <p className="text-sm font-semibold text-white truncate">{user.prenom} {user.nom}</p>
              <p className="text-xs text-slate-400 truncate">{user.role}</p>
            </div>
          )}
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
          >
            {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            {!sidebarCollapsed && <span>Réduire</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
