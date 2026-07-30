import { ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

const labels = {
  dashboard: 'Dashboard',
  caisse: 'Caisse',
  clients: 'Clients',
  crm: 'CRM',
  produits: 'Produits',
  devis: 'Devis',
  factures: 'Factures',
  stock: 'Stock',
  depots: 'Dépôts',
  emplacements: 'Emplacements',
  'lots-series': 'Lots / séries',
  picking: 'Picking',
  inventaire: 'Inventaire',
  fournisseurs: 'Fournisseurs',
  'bons-commande': 'Bons de commande',
  receptions: 'Bons de réception',
  rapports: 'Rapports',
  finance: 'Finance',
  production: 'Production',
  maintenance: 'Maintenance',
  qualite: 'Qualité',
  notifications: 'Notifications',
  'audit-securite': 'Audit sécurité',
  parametres: 'Paramètres',
  utilisateurs: 'Utilisateurs',
  profil: 'Profil',
  new: 'Nouveau',
  edit: 'Modifier',
};

export default function EnterpriseBreadcrumbs() {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);
  const items = segments.map((segment, index) => {
    const path = '/' + segments.slice(0, index + 1).join('/');
    const isNumeric = /^\d+$/.test(segment);
    return {
      label: isNumeric ? 'Détail' : labels[segment] || segment,
      path,
      isLast: index === segments.length - 1,
    };
  });

  if (!items.length) return null;

  return (
    <nav className="enterprise-breadcrumb flex items-center gap-1.5 min-w-0">
      {items.map((item, index) => (
        <div key={item.path} className="flex items-center gap-1.5 min-w-0">
          {index > 0 && <ChevronRight size={14} className="text-slate-400 shrink-0" />}
          {item.isLast ? (
            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">{item.label}</span>
          ) : (
            <Link to={item.path} className="truncate hover:text-slate-900 dark:hover:text-white">
              {item.label}
            </Link>
          )}
        </div>
      ))}
    </nav>
  );
}
