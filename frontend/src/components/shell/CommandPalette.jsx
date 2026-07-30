import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Command } from 'lucide-react';
import useUIStore from '../../store/uiStore';

const shortcuts = [
  { label: 'Dashboard', path: '/dashboard', group: 'Navigation' },
  { label: 'Clients', path: '/clients', group: 'Sales' },
  { label: 'Devis', path: '/devis', group: 'Sales' },
  { label: 'Factures', path: '/factures', group: 'Sales' },
  { label: 'Produits', path: '/produits', group: 'Inventory' },
  { label: 'Stock', path: '/stock', group: 'Inventory' },
  { label: 'Fournisseurs', path: '/fournisseurs', group: 'Logistics' },
  { label: 'Rapports', path: '/rapports', group: 'Finance' },
  { label: 'Finance', path: '/finance', group: 'Finance' },
  { label: 'Paramètres', path: '/parametres', group: 'Settings' },
];

export default function CommandPalette() {
  const navigate = useNavigate();
  const { commandPaletteOpen, setCommandPaletteOpen } = useUIStore();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!commandPaletteOpen) setQuery('');
  }, [commandPaletteOpen]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setCommandPaletteOpen(false);
    };

    if (commandPaletteOpen) window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  const results = useMemo(() => {
    const value = query.trim().toLowerCase();
    return shortcuts.filter((item) =>
      !value || item.label.toLowerCase().includes(value) || item.group.toLowerCase().includes(value)
    );
  }, [query]);

  if (!commandPaletteOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] bg-slate-950/40 backdrop-blur-sm flex items-start justify-center px-4 pt-24">
      <div className="w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          <Search size={18} className="text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une page ou une action..."
            className="w-full bg-transparent outline-none text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
            <Command size={14} /> K
          </div>
        </div>
        <div className="max-h-[60vh] overflow-y-auto custom-scrollbar p-2">
          {results.map((item) => (
            <button
              key={item.path}
              onClick={() => {
                navigate(item.path);
                setCommandPaletteOpen(false);
              }}
              className="w-full flex items-center justify-between rounded-2xl px-4 py-3 text-left hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            >
              <div>
                <p className="font-medium text-slate-900 dark:text-slate-100">{item.label}</p>
                <p className="text-xs text-slate-500">{item.group}</p>
              </div>
              <span className="text-xs text-slate-400">{item.path}</span>
            </button>
          ))}
          {results.length === 0 && (
            <div className="px-4 py-8 text-sm text-slate-500 text-center">Aucun résultat</div>
          )}
        </div>
      </div>
    </div>
  );
}
