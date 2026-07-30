import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UsersRound,
  ShoppingCart,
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
} from 'lucide-react';
import { useState } from 'react';
import BrandLogo from '../brand/BrandLogo';
import useAuthStore from '../../store/authStore';
import useUIStore from '../../store/uiStore';
import { cn } from '../../lib/utils';

const menuItems = [
  {
    label: 'Dashboard',
    icon: LayoutDashboard,
    path: '/dashboard',
    permission: 'dashboard',
  },
  {
    label: 'Clients',
    icon: Users,
    path: '/clients',
    permission: 'clients',
  },
  {
    label: 'CRM',
    icon: UsersRound,
    path: '/crm',
    permission: 'crm',
  },
  /*{
    label: 'Caisse',
    icon: ShoppingCart,
    path: '/caisse',
    roles: ['ADMIN', 'GESTIONNAIRE_COMMERCIAL', 'VENDEUR'],
  },*/
  {
    label: 'Ventes',
    icon: ShoppingCart,
    children: [
      { label: 'Devis', path: '/devis', icon: FileText, permission: 'devis' },
      { label: 'Factures', path: '/factures', icon: Receipt, permission: 'factures' },
    ],
  },
  {
    label: 'Produits',
    icon: Package,
    path: '/produits',
    permission: 'produits',
  },
  {
    label: 'Gestion stock',
    icon: Warehouse,
    permission: 'stock',
    children: [
      { label: 'Vue stock', path: '/stock', icon: Warehouse },
      { label: 'Dépôts', path: '/depots', icon: Package },
      { label: 'Emplacements', path: '/emplacements', icon: MapPinned },
      { label: 'Lots / séries', path: '/lots-series', icon: Boxes },
      { label: 'Picking', path: '/picking', icon: ClipboardCheck },
      { label: 'Inventaire', path: '/inventaire', icon: ClipboardList },
    ],
  },
  {
    label: 'Achats',
    icon: Truck,
    permission: 'achats',
    children: [
      { label: 'Fournisseurs', path: '/fournisseurs', icon: Users },
      { label: 'Bons de commande', path: '/bons-commande', icon: ShoppingCart },
      { label: 'Bons de réceptions', path: '/receptions', icon: Package },
    ],
  },
  {
    label: 'Rapports',
    icon: BarChart3,
    path: '/rapports',
    permission: 'rapports',
  },
  {
    label: 'Finance',
    icon: Landmark,
    path: '/finance',
    permission: 'finance',
  },
  {
    label: 'Production',
    icon: Factory,
    path: '/production',
    permission: 'production',
  },
  {
    label: 'Maintenance',
    icon: Wrench,
    path: '/maintenance',
    permission: 'maintenance',
  },
  {
    label: 'Qualité',
    icon: ShieldCheck,
    path: '/qualite',
    permission: 'quality',
  },
  {
    label: 'Notifications',
    icon: Bell,
    path: '/notifications',
    permission: 'notifications',
  },
  {
    label: 'Audit sécurité',
    icon: Shield,
    path: '/audit-securite',
    permission: 'security.audit',
  },
  {
    label: 'Paramètres',
    icon: Settings,
    path: '/parametres',
    permission: 'parametres',
  },
  {
    label: 'Utilisateurs',
    icon: UserCog,
    path: '/utilisateurs',
    permission: 'utilisateurs',
  },
];

function SidebarItem({ item, collapsed }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const hasChildren = item.children && item.children.length > 0;
  const isActive = hasChildren
    ? item.children.some((child) => location.pathname.startsWith(child.path))
    : location.pathname.startsWith(item.path);

  const Icon = item.icon;

  if (hasChildren) {
    if (collapsed) {
      return (
        <div className="space-y-1">
          {item.children.map((child) => {
            const ChildIcon = child.icon || Icon;

            return (
              <NavLink
                key={child.path}
                to={child.path}
                title={child.label}
                className={({ isActive: active }) =>
                  cn(
                    active ? 'sidebar-link-active' : 'sidebar-link',
                    'justify-center px-0'
                  )
                }
              >
                <ChildIcon size={20} />
              </NavLink>
            );
          })}
        </div>
      );
    }

    return (
      <div>
        <button
          onClick={() => setOpen(!open)}
          className={cn(
            'w-full sidebar-link',
            isActive && 'text-white bg-white/10'
          )}
        >
          <Icon size={20} />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">{item.label}</span>
              <ChevronDown
                size={16}
                className={cn(
                  'transition-transform duration-200',
                  open && 'rotate-180'
                )}
              />
            </>
          )}
        </button>
        {open && !collapsed && (
          <div className="ml-8 mt-1 space-y-0.5 animate-fade-in">
            {item.children.map((child) => (
              <NavLink
                key={child.path}
                to={child.path}
                className={({ isActive: active }) =>
                    cn(
                      'block px-3 py-2 rounded-lg text-sm transition-all duration-200',
                      active
                        ? 'text-white bg-accent-500/30 font-medium ring-1 ring-accent-300/30'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    )
                  }
                >
                {child.label}
              </NavLink>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <NavLink
      to={item.path}
      className={({ isActive: active }) =>
        cn(active ? 'sidebar-link-active' : 'sidebar-link')
      }
      title={collapsed ? item.label : undefined}
    >
      <Icon size={20} />
      {!collapsed && <span>{item.label}</span>}
    </NavLink>
  );
}

export default function Sidebar() {
  const { user, hasAnyRole, hasPermission } = useAuthStore();
  const { sidebarOpen, setSidebarOpen, sidebarCollapsed, toggleSidebarCollapsed } = useUIStore();

  const canShow = (item) => {
    if (item.roles && !hasAnyRole(...item.roles)) return false;
    if (item.permission && !hasPermission(item.permission)) return false;
    return true;
  };

  const filteredMenu = menuItems
    .map((item) => item.children ? { ...item, children: item.children.filter(canShow) } : item)
    .filter((item) => item.children ? item.children.length > 0 && canShow(item) : canShow(item));

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed top-0 left-0 z-50 h-screen bg-gradient-to-b from-primary-950 via-primary-900 to-primary-950 shadow-sidebar',
          'flex flex-col transition-all duration-300 ease-in-out',
          'lg:relative lg:translate-x-0',
          sidebarCollapsed ? 'w-[72px]' : 'w-[260px]',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Logo / Header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-white/10 bg-white/5">
          {!sidebarCollapsed && (
            <BrandLogo />
          )}
          {sidebarCollapsed && (
            <BrandLogo compact className="justify-center mx-auto" />
          )}
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-300 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto custom-scrollbar">
          {filteredMenu.map((item) => (
            <SidebarItem key={item.label} item={item} collapsed={sidebarCollapsed} />
          ))}
        </nav>

        {/* User info */}
        {!sidebarCollapsed && user && (
          <div className="p-4 border-t border-white/10 bg-white/5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-accent-500 flex items-center justify-center text-white font-semibold text-sm shadow-md shadow-accent-500/20">
                {user.prenom?.[0]}{user.nom?.[0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-medium truncate">
                  {user.prenom} {user.nom}
                </p>
                <p className="text-slate-300 text-xs truncate">{user.role}</p>
              </div>
            </div>
          </div>
        )}

        {/* Collapse toggle (desktop) */}
        <button
          onClick={toggleSidebarCollapsed}
          className="hidden lg:flex items-center justify-center h-10 border-t border-white/10 text-slate-300 hover:text-white hover:bg-white/5 transition-colors"
        >
          {sidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </aside>
    </>
  );
}
