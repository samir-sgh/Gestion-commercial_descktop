import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Boxes, CalendarClock, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { stockApi, stockLotsApi } from '../api/produits';
import referentielApi from '../api/referentiel';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { cn } from '../lib/utils';

const emptyForm = {
  id: null,
  produit_id: '',
  depot_id: '',
  emplacement_id: '',
  numero_lot: '',
  numero_serie: '',
  quantite: '',
  date_expiration: '',
  statut: 'ACTIF',
  notes: '',
};

const formatDate = (value) => {
  if (!value) return '-';
  return new Intl.DateTimeFormat('fr-FR').format(new Date(value));
};

const toDateInputValue = (date) => date.toISOString().slice(0, 10);

const addDays = (days) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return toDateInputValue(date);
};

const getExpirationState = (value) => {
  if (!value) return { label: 'Sans date', className: 'badge bg-gray-100 text-gray-600', level: 'none' };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiration = new Date(value);
  expiration.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((expiration - today) / 86400000);

  if (diffDays < 0) return { label: 'Expiré', className: 'badge badge-danger', level: 'expired' };
  if (diffDays <= 30) return { label: `${diffDays} j`, className: 'badge badge-warning', level: 'soon' };
  return { label: 'OK', className: 'badge badge-success', level: 'ok' };
};

export default function LotsSeriesPage() {
  const [lots, setLots] = useState([]);
  const [products, setProducts] = useState([]);
  const [depots, setDepots] = useState([]);
  const [emplacements, setEmplacements] = useState([]);
  const [filters, setFilters] = useState({ search: '', depot_id: '', statut: '', expiration_avant: '' });
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = async (nextFilters = filters) => {
    setLoading(true);
    try {
      const [lotsRes, stockRes, depotsData, emplacementsData] = await Promise.all([
        stockLotsApi.getLots(nextFilters),
        stockApi.getOverview({ actif: true }),
        referentielApi.getDepots(),
        referentielApi.getEmplacements({ actif: true }),
      ]);
      setLots(lotsRes?.data || []);
      setProducts(stockRes?.data?.data || []);
      setDepots(Array.isArray(depotsData) ? depotsData : []);
      setEmplacements(Array.isArray(emplacementsData) ? emplacementsData : []);
    } catch (error) {
      toast.error('Erreur lors du chargement des lots/séries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredEmplacements = useMemo(() => {
    return emplacements.filter((item) => String(item.depot_id) === String(form.depot_id));
  }, [emplacements, form.depot_id]);

  const expirationSummary = useMemo(() => {
    return lots.reduce((summary, lot) => {
      const state = getExpirationState(lot.date_expiration).level;
      if (state === 'expired') summary.expired += 1;
      if (state === 'soon') summary.soon += 1;
      if (!lot.date_expiration) summary.withoutDate += 1;
      return summary;
    }, { expired: 0, soon: 0, withoutDate: 0 });
  }, [lots]);

  const handleSearch = async (event) => {
    event.preventDefault();
    await loadData(filters);
  };

  const applyQuickExpirationFilter = async (mode) => {
    const nextFilters = {
      ...filters,
      statut: mode === 'expired' ? '' : filters.statut,
      expiration_avant: mode === 'expired' ? addDays(-1) : mode === 'soon' ? addDays(30) : '',
    };
    setFilters(nextFilters);
    await loadData(nextFilters);
  };

  const openCreateForm = () => {
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEditForm = (lot) => {
    setForm({
      id: lot.id,
      produit_id: String(lot.produit_id),
      depot_id: String(lot.depot_id),
      emplacement_id: lot.emplacement_id ? String(lot.emplacement_id) : '',
      numero_lot: lot.numero_lot || '',
      numero_serie: lot.numero_serie || '',
      quantite: String(lot.quantite || 0),
      date_expiration: lot.date_expiration || '',
      statut: lot.statut || 'ACTIF',
      notes: lot.notes || '',
    });
    setShowForm(true);
  };

  const generateLotNumber = () => {
    const year = new Date().getFullYear();
    const next = String(lots.length + 1).padStart(4, '0');
    setForm((prev) => ({ ...prev, numero_lot: `LOT-${year}-${next}` }));
  };

  const generateSerialNumber = () => {
    const stamp = Date.now().toString().slice(-8);
    setForm((prev) => ({ ...prev, numero_serie: `SN-${stamp}` }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.produit_id || !form.depot_id) {
      toast.error('Produit et dépôt obligatoires');
      return;
    }

    if (!form.numero_lot.trim() && !form.numero_serie.trim()) {
      toast.error('Numéro de lot ou numéro de série obligatoire');
      return;
    }

    setSaving(true);
    try {
      if (form.id) {
        await stockLotsApi.updateLot(form);
        toast.success('Lot/série modifié');
      } else {
        await stockLotsApi.createLot(form);
        toast.success('Lot/série créé');
      }
      setShowForm(false);
      setForm(emptyForm);
      await loadData();
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors de l’enregistrement');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lot) => {
    if (!window.confirm('Archiver ce lot/série ?')) return;

    try {
      await stockLotsApi.deleteLot(lot.id);
      toast.success('Lot/série archivé');
      await loadData();
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors de la suppression');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Lots / séries</h1>
          <p className="mt-1 text-sm text-gray-500">Suivez les lots, numéros de série et dates d’expiration par dépôt et emplacement.</p>
        </div>
        <button onClick={openCreateForm} className="btn-primary">
          <Plus size={16} /> Ajouter lot/série
        </button>
      </div>

      <form onSubmit={handleSearch} className="card p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_180px_180px_auto] md:items-end">
          <div>
            <label className="label">Recherche</label>
            <div className="relative">
              <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={filters.search} onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))} className="input pl-11" placeholder="Lot, série ou produit" />
            </div>
          </div>
          <div>
            <label className="label">Dépôt</label>
            <select value={filters.depot_id} onChange={(event) => setFilters((prev) => ({ ...prev, depot_id: event.target.value }))} className="input">
              <option value="">Tous</option>
              {depots.map((depot) => <option key={depot.id} value={depot.id}>{depot.nom}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Statut</label>
            <select value={filters.statut} onChange={(event) => setFilters((prev) => ({ ...prev, statut: event.target.value }))} className="input">
              <option value="">Tous</option>
              <option value="ACTIF">Actif</option>
              <option value="BLOQUE">Bloqué</option>
              <option value="EXPIRE">Expiré</option>
              <option value="ARCHIVE">Archivé</option>
            </select>
          </div>
          <div>
            <label className="label">Expiration avant</label>
            <input type="date" value={filters.expiration_avant} onChange={(event) => setFilters((prev) => ({ ...prev, expiration_avant: event.target.value }))} className="input" />
          </div>
          <button type="submit" className="btn-secondary justify-center">
            <Search size={16} /> Filtrer
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button onClick={() => applyQuickExpirationFilter('expired')} className="card p-4 text-left transition hover:border-danger-200 hover:bg-danger-50/40">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Lots expirés</p>
              <p className="mt-1 text-2xl font-bold text-danger-700">{expirationSummary.expired}</p>
            </div>
            <AlertTriangle className="text-danger-500" size={26} />
          </div>
        </button>
        <button onClick={() => applyQuickExpirationFilter('soon')} className="card p-4 text-left transition hover:border-warning-200 hover:bg-warning-50/40">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Expire dans 30 jours</p>
              <p className="mt-1 text-2xl font-bold text-warning-700">{expirationSummary.soon}</p>
            </div>
            <CalendarClock className="text-warning-600" size={26} />
          </div>
        </button>
        <button onClick={() => applyQuickExpirationFilter('clear')} className="card p-4 text-left transition hover:border-primary-200 hover:bg-primary-50/40">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Sans date expiration</p>
              <p className="mt-1 text-2xl font-bold text-gray-900">{expirationSummary.withoutDate}</p>
            </div>
            <Boxes className="text-primary-600" size={26} />
          </div>
        </button>
      </div>

      {loading ? <LoadingSpinner /> : lots.length === 0 ? (
        <div className="card p-12 text-center">
          <Boxes size={48} className="mx-auto mb-4 text-gray-300" />
          <h3 className="mb-2 text-lg font-semibold text-gray-700">Aucun lot ou série</h3>
          <p className="mb-4 text-sm text-gray-500">Commencez par créer un lot ou un numéro de série pour un produit.</p>
          <button onClick={openCreateForm} className="btn-primary mx-auto">
            <Plus size={16} /> Ajouter lot/série
          </button>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>Lot</th>
                  <th>Série</th>
                  <th>Dépôt</th>
                  <th>Emplacement</th>
                  <th className="text-right">Qté</th>
                  <th>Expiration</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {lots.map((lot) => {
                  const expiration = getExpirationState(lot.date_expiration);
                  return (
                  <tr key={lot.id} className={cn(expiration.level === 'expired' && 'bg-danger-50/50', expiration.level === 'soon' && 'bg-warning-50/40')}>
                    <td>
                      <div className="font-medium text-gray-900">{lot.produit_nom}</div>
                      <div className="text-xs text-gray-400">{lot.produit_reference || '-'}</div>
                    </td>
                    <td className="font-mono text-sm">{lot.numero_lot || '-'}</td>
                    <td className="font-mono text-sm">{lot.numero_serie || '-'}</td>
                    <td>{lot.depot_nom || '-'}</td>
                    <td>{lot.emplacement_code ? `${lot.emplacement_code} - ${lot.emplacement_nom}` : '-'}</td>
                    <td className="text-right font-mono">{lot.quantite}</td>
                    <td>
                      <div className="flex flex-col gap-1">
                        <span>{formatDate(lot.date_expiration)}</span>
                        <span className={expiration.className}>{expiration.label}</span>
                      </div>
                    </td>
                    <td><span className={cn('badge', lot.statut === 'ACTIF' ? 'badge-success' : lot.statut === 'EXPIRE' ? 'badge-danger' : 'badge-warning')}>{lot.statut}</span></td>
                    <td className="text-right">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openEditForm(lot)} className="rounded-lg p-2 text-primary-600 hover:bg-primary-50">
                          <Edit2 size={16} />
                        </button>
                        <button onClick={() => handleDelete(lot)} className="rounded-lg p-2 text-danger-600 hover:bg-danger-50">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">{form.id ? 'Modifier lot/série' : 'Ajouter lot/série'}</h2>
                <p className="text-sm text-gray-500">Associez un lot ou numéro de série à un produit en stock.</p>
              </div>
              <button type="button" onClick={() => setShowForm(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="label">Produit <span className="text-danger-500">*</span></label>
                <select value={form.produit_id} onChange={(event) => setForm((prev) => ({ ...prev, produit_id: event.target.value }))} className="input">
                  <option value="">Sélectionner...</option>
                  {products.map((product) => <option key={product.produit_id} value={product.produit_id}>{product.reference} - {product.nom}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Dépôt <span className="text-danger-500">*</span></label>
                <select value={form.depot_id} onChange={(event) => setForm((prev) => ({ ...prev, depot_id: event.target.value, emplacement_id: '' }))} className="input">
                  <option value="">Sélectionner...</option>
                  {depots.map((depot) => <option key={depot.id} value={depot.id}>{depot.nom}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Emplacement</label>
                <select value={form.emplacement_id} onChange={(event) => setForm((prev) => ({ ...prev, emplacement_id: event.target.value }))} className="input">
                  <option value="">Aucun</option>
                  {filteredEmplacements.map((item) => <option key={item.id} value={item.id}>{item.code} - {item.nom}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Numéro lot</label>
                <div className="flex gap-2">
                  <input value={form.numero_lot} onChange={(event) => setForm((prev) => ({ ...prev, numero_lot: event.target.value.toUpperCase() }))} className="input" />
                  <button type="button" onClick={generateLotNumber} className="btn-secondary whitespace-nowrap">Générer</button>
                </div>
              </div>
              <div>
                <label className="label">Numéro série</label>
                <div className="flex gap-2">
                  <input value={form.numero_serie} onChange={(event) => setForm((prev) => ({ ...prev, numero_serie: event.target.value.toUpperCase() }))} className="input" />
                  <button type="button" onClick={generateSerialNumber} className="btn-secondary whitespace-nowrap">Générer</button>
                </div>
              </div>
              <div>
                <label className="label">Quantité</label>
                <input type="number" min="0" step="0.001" value={form.quantite} onChange={(event) => setForm((prev) => ({ ...prev, quantite: event.target.value }))} className="input" />
              </div>
              <div>
                <label className="label">Date expiration</label>
                <input type="date" value={form.date_expiration} onChange={(event) => setForm((prev) => ({ ...prev, date_expiration: event.target.value }))} className="input" />
              </div>
              <div>
                <label className="label">Statut</label>
                <select value={form.statut} onChange={(event) => setForm((prev) => ({ ...prev, statut: event.target.value }))} className="input">
                  <option value="ACTIF">Actif</option>
                  <option value="BLOQUE">Bloqué</option>
                  <option value="EXPIRE">Expiré</option>
                  <option value="ARCHIVE">Archivé</option>
                </select>
              </div>
              <div>
                <label className="label">Notes</label>
                <input value={form.notes} onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))} className="input" />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-200 px-5 py-4">
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary" disabled={saving}>Annuler</button>
              <button type="submit" className="btn-primary" disabled={saving}>
                <Plus size={16} /> {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
