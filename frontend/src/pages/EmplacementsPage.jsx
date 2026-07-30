import { useEffect, useMemo, useState } from 'react';
import { Edit2, History, MapPinned, Plus, Search, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import referentielApi from '../api/referentiel';
import { stockApi } from '../api/produits';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { cn } from '../lib/utils';

const emptyForm = {
  id: null,
  depot_id: '',
  parent_id: '',
  code: '',
  nom: '',
  type: 'EMPLACEMENT',
  actif: true,
};

const typeOptions = ['ZONE', 'RAYON', 'ETAGERE', 'CASIER', 'EMPLACEMENT'];

export default function EmplacementsPage() {
  const [depots, setDepots] = useState([]);
  const [emplacements, setEmplacements] = useState([]);
  const [filters, setFilters] = useState({ depot_id: '', search: '' });
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedEmplacement, setSelectedEmplacement] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [depotsData, emplacementsData] = await Promise.all([
        referentielApi.getDepots(),
        referentielApi.getEmplacements(filters),
      ]);
      setDepots(Array.isArray(depotsData) ? depotsData : []);
      setEmplacements(Array.isArray(emplacementsData) ? emplacementsData : []);
    } catch (error) {
      toast.error('Erreur lors du chargement des emplacements');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const parentOptions = useMemo(() => {
    return emplacements.filter((item) => {
      if (!form.depot_id || String(item.depot_id) !== String(form.depot_id)) return false;
      if (form.id && item.id === form.id) return false;
      return item.actif;
    });
  }, [emplacements, form.depot_id, form.id]);

  const handleSearch = async (event) => {
    event.preventDefault();
    await loadData();
  };

  const openCreateForm = () => {
    setForm({ ...emptyForm, depot_id: filters.depot_id || '' });
    setShowForm(true);
  };

  const openEditForm = (item) => {
    setForm({
      id: item.id,
      depot_id: String(item.depot_id),
      parent_id: item.parent_id ? String(item.parent_id) : '',
      code: item.code || '',
      nom: item.nom || '',
      type: item.type || 'EMPLACEMENT',
      actif: Boolean(item.actif),
    });
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.depot_id || !form.code.trim() || !form.nom.trim()) {
      toast.error('Dépôt, code et nom sont obligatoires');
      return;
    }

    setSaving(true);
    try {
      if (form.id) {
        await referentielApi.updateEmplacement(form);
        toast.success('Emplacement modifié');
      } else {
        await referentielApi.createEmplacement(form);
        toast.success('Emplacement créé');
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

  const generateCode = () => {
    const typePrefix = {
      ZONE: 'Z',
      RAYON: 'R',
      ETAGERE: 'E',
      CASIER: 'C',
      EMPLACEMENT: 'EMP',
    }[form.type] || 'EMP';
    const parent = parentOptions.find((item) => String(item.id) === String(form.parent_id));
    const nextNumber = String(emplacements.filter((item) => String(item.depot_id) === String(form.depot_id)).length + 1).padStart(2, '0');
    const code = parent?.code ? `${parent.code}-${typePrefix}${nextNumber}` : `${typePrefix}${nextNumber}`;

    setForm((prev) => ({ ...prev, code }));
  };

  const generateName = () => {
    const typeLabel = {
      ZONE: 'Zone',
      RAYON: 'Rayon',
      ETAGERE: 'Étagère',
      CASIER: 'Casier',
      EMPLACEMENT: 'Emplacement',
    }[form.type] || 'Emplacement';
    const parent = parentOptions.find((item) => String(item.id) === String(form.parent_id));
    const baseCode = form.code.trim() || `${typeLabel} ${String(emplacements.length + 1).padStart(2, '0')}`;
    const nom = parent?.nom ? `${typeLabel} ${baseCode} - ${parent.nom}` : `${typeLabel} ${baseCode}`;

    setForm((prev) => ({ ...prev, nom }));
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Supprimer l'emplacement ${item.code} ?`)) return;

    try {
      await referentielApi.deleteEmplacement(item.id);
      toast.success('Emplacement supprimé');
      await loadData();
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors de la suppression');
    }
  };

  const formatDate = (value) => {
    if (!value) return '-';
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  };

  const movementBadge = (type) => {
    if (type === 'ENTREE') return 'badge-success';
    if (type === 'SORTIE') return 'badge-danger';
    if (type === 'TRANSFERT') return 'badge-primary';
    return 'badge-warning';
  };

  const openHistory = async (item) => {
    setSelectedEmplacement(item);
    setShowHistory(true);
    setHistoryLoading(true);
    try {
      const response = await stockApi.getAllMouvements({ emplacement_id: item.id, limit: 100 });
      setHistory(response?.data || []);
    } catch (error) {
      toast.error('Erreur lors du chargement de l’historique emplacement');
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Emplacements dépôt</h1>
          <p className="mt-1 text-sm text-gray-500">Structurez vos dépôts en zones, rayons, étagères et casiers.</p>
        </div>
        <button onClick={openCreateForm} className="btn-primary">
          <Plus size={16} /> Ajouter emplacement
        </button>
      </div>

      <form onSubmit={handleSearch} className="card p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[240px_1fr_auto] md:items-end">
          <div>
            <label className="label">Dépôt</label>
            <select value={filters.depot_id} onChange={(event) => setFilters((prev) => ({ ...prev, depot_id: event.target.value }))} className="input">
              <option value="">Tous les dépôts</option>
              {depots.map((depot) => <option key={depot.id} value={depot.id}>{depot.nom}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Recherche</label>
            <div className="relative">
              <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={filters.search} onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))} className="input pl-11" placeholder="Code ou nom emplacement" />
            </div>
          </div>
          <button type="submit" className="btn-secondary justify-center">
            <Search size={16} /> Filtrer
          </button>
        </div>
      </form>

      {loading ? <LoadingSpinner /> : emplacements.length === 0 ? (
        <div className="card p-12 text-center">
          <MapPinned size={48} className="mx-auto mb-4 text-gray-300" />
          <h3 className="mb-2 text-lg font-semibold text-gray-700">Aucun emplacement</h3>
          <p className="mb-4 text-sm text-gray-500">Créez vos zones, rayons ou casiers pour préparer le WMS.</p>
          <button onClick={openCreateForm} className="btn-primary mx-auto">
            <Plus size={16} /> Ajouter emplacement
          </button>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Nom</th>
                  <th>Dépôt</th>
                  <th>Parent</th>
                  <th>Type</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {emplacements.map((item) => (
                  <tr key={item.id}>
                    <td className="font-bold text-gray-900">{item.code}</td>
                    <td>{item.nom}</td>
                    <td>{item.depot_nom || '-'}</td>
                    <td>{item.parent_code || '-'}</td>
                    <td><span className="badge badge-primary">{item.type}</span></td>
                    <td><span className={cn('badge', item.actif ? 'badge-success' : 'badge-danger')}>{item.actif ? 'Actif' : 'Inactif'}</span></td>
                    <td className="text-right">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openHistory(item)} className="rounded-lg p-2 text-accent-600 hover:bg-accent-50" title="Historique">
                          <History size={16} />
                        </button>
                        <button onClick={() => openEditForm(item)} className="rounded-lg p-2 text-primary-600 hover:bg-primary-50" title="Modifier">
                          <Edit2 size={16} />
                        </button>
                        <button onClick={() => handleDelete(item)} className="rounded-lg p-2 text-danger-600 hover:bg-danger-50" title="Supprimer">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">{form.id ? 'Modifier emplacement' : 'Ajouter emplacement'}</h2>
                <p className="text-sm text-gray-500">Définissez une zone, rayon, étagère ou casier dans un dépôt.</p>
              </div>
              <button type="button" onClick={() => setShowForm(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
              <div>
                <label className="label">Dépôt <span className="text-danger-500">*</span></label>
                <select value={form.depot_id} onChange={(event) => setForm((prev) => ({ ...prev, depot_id: event.target.value, parent_id: '' }))} className="input">
                  <option value="">Sélectionner...</option>
                  {depots.map((depot) => <option key={depot.id} value={depot.id}>{depot.nom}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Parent</label>
                <select value={form.parent_id} onChange={(event) => setForm((prev) => ({ ...prev, parent_id: event.target.value }))} className="input">
                  <option value="">Aucun</option>
                  {parentOptions.map((item) => <option key={item.id} value={item.id}>{item.code} - {item.nom}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Code <span className="text-danger-500">*</span></label>
                <div className="flex gap-2">
                  <input value={form.code} onChange={(event) => setForm((prev) => ({ ...prev, code: event.target.value.toUpperCase() }))} className="input" placeholder="Ex: A-R03-C12" />
                  <button type="button" onClick={generateCode} className="btn-secondary whitespace-nowrap">Générer</button>
                </div>
              </div>
              <div>
                <label className="label">Nom <span className="text-danger-500">*</span></label>
                <div className="flex gap-2">
                  <input value={form.nom} onChange={(event) => setForm((prev) => ({ ...prev, nom: event.target.value }))} className="input" placeholder="Ex: Casier B12" />
                  <button type="button" onClick={generateName} className="btn-secondary whitespace-nowrap">Générer</button>
                </div>
              </div>
              <div>
                <label className="label">Type</label>
                <select value={form.type} onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value }))} className="input">
                  {typeOptions.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </div>
              <label className="mt-7 flex items-center gap-2 text-sm font-medium text-gray-700">
                <input type="checkbox" checked={form.actif} onChange={(event) => setForm((prev) => ({ ...prev, actif: event.target.checked }))} />
                Actif
              </label>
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

      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4">
          <div className="w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Historique emplacement</h2>
                <p className="text-sm text-gray-500">{selectedEmplacement?.code} - {selectedEmplacement?.nom}</p>
              </div>
              <button type="button" onClick={() => setShowHistory(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>

            {historyLoading ? <div className="p-8"><LoadingSpinner /></div> : (
              <div className="max-h-[70vh] overflow-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Produit</th>
                      <th>Lot/Série</th>
                      <th>Type</th>
                      <th className="text-right">Quantité</th>
                      <th className="text-right">Avant</th>
                      <th className="text-right">Après</th>
                      <th>Référence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="py-10 text-center text-gray-400">Aucun mouvement pour cet emplacement.</td>
                      </tr>
                    ) : history.map((movement) => (
                      <tr key={movement.id}>
                        <td className="text-sm text-gray-500 whitespace-nowrap">{formatDate(movement.created_at)}</td>
                        <td>
                          <div className="font-medium text-gray-900">{movement.produit_nom || `Produit #${movement.produit_id}`}</div>
                          <div className="text-xs text-gray-400">{movement.produit_reference || '-'}</div>
                        </td>
                        <td className="text-sm text-gray-600">{movement.numero_lot || movement.numero_serie || '-'}</td>
                        <td><span className={cn('badge', movementBadge(movement.type))}>{movement.type}</span></td>
                        <td className="text-right font-semibold tabular-nums">{movement.quantite}</td>
                        <td className="text-right text-gray-500 tabular-nums">{movement.stock_avant}</td>
                        <td className="text-right font-medium tabular-nums">{movement.stock_apres}</td>
                        <td className="text-sm text-gray-500">{movement.reference_document || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
