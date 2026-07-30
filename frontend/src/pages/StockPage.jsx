import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Package, AlertTriangle, Search, TrendingUp,
  ArrowDown, ArrowUp, BarChart3, History, ArrowLeftRight, X, RefreshCw, MapPin,
} from 'lucide-react';
import { stockApi, stockLotsApi } from '../api/produits';
import referentielApi from '../api/referentiel';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import StatCard from '../components/shared/StatCard';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';
import { formatMontant } from '../utils/formatters';

export default function StockPage() {
  const [searchParams] = useSearchParams();
  const [stockData, setStockData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [mouvements, setMouvements] = useState([]);
  const [depots, setDepots] = useState([]);
  const [emplacements, setEmplacements] = useState([]);
  const [lots, setLots] = useState([]);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [showAlertesOnly, setShowAlertesOnly] = useState(searchParams.get('alertes') === '1');
  const [movementType, setMovementType] = useState('ALL');
  const [showTransferDialog, setShowTransferDialog] = useState(false);
  const [showMovementDialog, setShowMovementDialog] = useState(false);
  const [showLocationDialog, setShowLocationDialog] = useState(false);
  const [transferSaving, setTransferSaving] = useState(false);
  const [movementSaving, setMovementSaving] = useState(false);
  const [locationSaving, setLocationSaving] = useState(false);
  const [transferForm, setTransferForm] = useState({
    produit_id: '',
    depot_source_id: '',
    depot_destination_id: '',
    lot_id: '',
    emplacement_source_id: '',
    emplacement_destination_id: '',
    quantite: '',
    reference_document: '',
  });
  const [locationForm, setLocationForm] = useState({
    produit_id: '',
    depot_id: '',
    emplacement_id: '',
    produit_nom: '',
  });
  const [movementForm, setMovementForm] = useState({
    produit_id: '',
    depot_id: '',
    lot_id: '',
    type: 'ENTREE',
    quantite: '',
    reference_document: '',
  });

  const loadReferentiel = async () => {
    try {
      const data = await referentielApi.getAll();
      const locations = await referentielApi.getEmplacements({ actif: true });
      const lotRes = await stockLotsApi.getLots({ statut: 'ACTIF' });
      setDepots(Array.isArray(data.depots) ? data.depots : []);
      setEmplacements(Array.isArray(locations) ? locations : []);
      setLots(lotRes?.data || []);
    } catch (error) {
      toast.error('Erreur lors du chargement des dépôts');
    }
  };

  const loadStock = async () => {
    setLoading(true);
    try {
      const params = {};
      const effectiveSearch = searchParams.get('search') || search;
      if (effectiveSearch) params.search = effectiveSearch;
      if (showAlertesOnly) params.alerte = true;

      const { data: res } = await stockApi.getOverview(params);
      setStockData(res.data);
      setSummary(res.summary);
    } catch (error) {
      toast.error('Erreur lors du chargement du stock');
    } finally {
      setLoading(false);
    }
  };

  const loadMouvements = async () => {
    setHistoryLoading(true);
    try {
      const params = { limit: 50 };
      if (movementType !== 'ALL') params.type = movementType;

      const res = await stockApi.getAllMouvements(params);
      setMouvements(res?.data || []);
    } catch (error) {
      toast.error('Erreur lors du chargement de l’historique stock');
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    setShowAlertesOnly(searchParams.get('alertes') === '1');
    setSearch(searchParams.get('search') || '');
  }, [searchParams]);

  useEffect(() => {
    loadReferentiel();
    loadStock();
  }, [showAlertesOnly, searchParams]);

  useEffect(() => {
    loadMouvements();
  }, [movementType]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadStock();
  };

  const formatDate = (value) => {
    if (!value) return '—';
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

  const selectedTransferProduct = stockData.find(
    (item) => String(item.produit_id) === String(transferForm.produit_id)
  );

  const openTransferDialog = (item = null) => {
    setTransferForm({
      produit_id: item?.produit_id ? String(item.produit_id) : '',
      depot_source_id: item?.depot_id ? String(item.depot_id) : '',
      depot_destination_id: '',
      lot_id: '',
      emplacement_source_id: item?.emplacement_id ? String(item.emplacement_id) : '',
      emplacement_destination_id: '',
      quantite: '',
      reference_document: '',
    });
    setShowTransferDialog(true);
  };

  const openMovementDialog = (item = null) => {
    setMovementForm({
      produit_id: item?.produit_id ? String(item.produit_id) : '',
      depot_id: item?.depot_id ? String(item.depot_id) : '',
      lot_id: '',
      type: 'ENTREE',
      quantite: '',
      reference_document: '',
    });
    setShowMovementDialog(true);
  };

  const openLocationDialog = (item) => {
    setLocationForm({
      produit_id: item?.produit_id ? String(item.produit_id) : '',
      depot_id: item?.depot_id ? String(item.depot_id) : '',
      emplacement_id: item?.emplacement_id ? String(item.emplacement_id) : '',
      produit_nom: item?.nom || '',
    });
    setShowLocationDialog(true);
  };

  const generateTransferReference = () => {
    const timestamp = Date.now().toString().slice(-6);
    setTransferForm((previous) => ({
      ...previous,
      reference_document: `TR-${new Date().getFullYear()}-${timestamp}`,
    }));
  };

  const generateMovementReference = () => {
    const prefix = movementForm.type === 'SORTIE' ? 'ST-S' : 'ST-E';
    const timestamp = Date.now().toString().slice(-6);
    setMovementForm((previous) => ({
      ...previous,
      reference_document: `${prefix}-${new Date().getFullYear()}-${timestamp}`,
    }));
  };

  const handleMovementSubmit = async (event) => {
    event.preventDefault();

    if (!movementForm.produit_id || !movementForm.depot_id) {
      toast.error('Produit et dépôt obligatoires');
      return;
    }

    if (Number(movementForm.quantite || 0) <= 0) {
      toast.error('La quantité doit être supérieure à zéro');
      return;
    }

    setMovementSaving(true);
    try {
      await stockApi.createMouvement(movementForm);
      toast.success('Mouvement stock enregistré');
      setShowMovementDialog(false);
      await loadStock();
      await loadMouvements();
      const lotRes = await stockLotsApi.getLots({ statut: 'ACTIF' });
      setLots(lotRes?.data || []);
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors du mouvement');
    } finally {
      setMovementSaving(false);
    }
  };

  const handleTransferSubmit = async (event) => {
    event.preventDefault();

    if (!transferForm.produit_id || !transferForm.depot_source_id || !transferForm.depot_destination_id) {
      toast.error('Produit, dépôt source et dépôt destination sont obligatoires');
      return;
    }

    if (transferForm.depot_source_id === transferForm.depot_destination_id) {
      toast.error('Les dépôts doivent être différents');
      return;
    }

    if (Number(transferForm.quantite || 0) <= 0) {
      toast.error('La quantité doit être supérieure à zéro');
      return;
    }

    setTransferSaving(true);

    try {
      await stockApi.createTransfer(transferForm);
      toast.success('Transfert de stock effectué');
      setShowTransferDialog(false);
      await loadStock();
      await loadMouvements();
      const lotRes = await stockLotsApi.getLots({ statut: 'ACTIF' });
      setLots(lotRes?.data || []);
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors du transfert');
    } finally {
      setTransferSaving(false);
    }
  };

  const handleLocationSubmit = async (event) => {
    event.preventDefault();

    if (!locationForm.produit_id || !locationForm.depot_id) {
      toast.error('Produit et dépôt obligatoires');
      return;
    }

    setLocationSaving(true);
    try {
      await stockApi.assignEmplacement(locationForm);
      toast.success('Emplacement affecté au stock');
      setShowLocationDialog(false);
      await loadStock();
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors de l’affectation');
    } finally {
      setLocationSaving(false);
    }
  };

  const locationOptions = emplacements.filter(
    (item) => String(item.depot_id) === String(locationForm.depot_id) && item.actif
  );
  const movementLotOptions = lots.filter(
    (lot) => String(lot.produit_id) === String(movementForm.produit_id) && String(lot.depot_id) === String(movementForm.depot_id)
  );
  const transferLotOptions = lots.filter(
    (lot) => String(lot.produit_id) === String(transferForm.produit_id) && String(lot.depot_id) === String(transferForm.depot_source_id)
  );
  const transferSourceEmplacements = emplacements.filter(
    (item) => String(item.depot_id) === String(transferForm.depot_source_id) && item.actif
  );
  const transferDestinationEmplacements = emplacements.filter(
    (item) => String(item.depot_id) === String(transferForm.depot_destination_id) && item.actif
  );

  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Gestion du Stock</h1>
            <p className="text-gray-500 text-sm mt-1">Vue d'ensemble et alertes</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => openMovementDialog()} className="btn-secondary">
              <TrendingUp size={16} /> Mouvement
            </button>
            <button onClick={() => openTransferDialog()} className="btn-primary">
              <ArrowLeftRight size={16} /> Transférer
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            icon={Package}
            label="Produits en stock"
            value={summary.totalProduits}
            color="primary"
          />
          <StatCard
            icon={BarChart3}
            label="Valeur totale du stock"
            value={`${formatMontant(summary.totalValeur)}`}
            color="accent"
          />
          <StatCard
            icon={AlertTriangle}
            label="Alertes stock bas"
            value={summary.nbAlertes}
            color={summary.nbAlertes > 0 ? 'danger' : 'success'}
          />
        </div>
      )}

      {/* Search & Filter */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <form onSubmit={handleSearch} className="flex-1 relative">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un produit..."
              className="input pl-11"
            />
          </form>
          <button
            onClick={() => setShowAlertesOnly(!showAlertesOnly)}
            className={cn(
              'btn-secondary',
              showAlertesOnly && 'bg-danger-50 border-danger-300 text-danger-700'
            )}
          >
            <AlertTriangle size={16} />
            {showAlertesOnly ? 'Toutes les lignes' : 'Alertes seulement'}
          </button>
        </div>
      </div>

      {/* Stock Table */}
      {loading ? <LoadingSpinner /> : (
        <div className="card overflow-hidden">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Produit</th>
                  <th>Emplacement</th>
                  <th className="text-right">Quantité</th>
                  <th className="text-right">Réservée</th>
                  <th className="text-right">Disponible</th>
                  <th className="text-right">CMUP</th>
                  <th className="text-right">Valeur</th>
                  <th className="text-right">Seuil min</th>
                  <th>État</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {stockData.length === 0 ? (
                  <tr>
                    <td colSpan="11" className="text-center py-8 text-gray-400">
                      {showAlertesOnly ? 'Aucune alerte de stock' : 'Aucun produit en stock'}
                    </td>
                  </tr>
                ) : stockData.map(item => (
                  <tr key={item.id} className={cn(item.alerte && 'bg-danger-50/50')}>
                    <td>
                      <span className="font-mono text-xs text-accent-600 bg-accent-50 px-2 py-1 rounded">
                        {item.reference}
                      </span>
                    </td>
                    <td className="font-medium text-gray-900">{item.nom}</td>
                    <td>
                      {item.emplacement_code ? (
                        <div className="text-sm">
                          <span className="font-semibold text-primary-700">{item.emplacement_code}</span>
                          <div className="text-xs text-gray-500">{item.emplacement_nom}</div>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-400">Non affecté</span>
                      )}
                    </td>
                    <td className="text-right font-mono text-sm">{item.quantite}</td>
                    <td className="text-right font-mono text-sm text-gray-500">{item.quantite_reservee}</td>
                    <td className="text-right font-mono text-sm font-semibold">
                      <span className={item.disponible <= 0 ? 'text-danger-600' : 'text-gray-900'}>
                        {item.disponible}
                      </span>
                    </td>
                    <td className="text-right font-mono text-sm">{formatMontant(item.cmup)}</td>
                    <td className="text-right font-mono text-sm font-semibold text-accent-700">
                      {formatMontant(item.valeur_stock)}
                    </td>
                    <td className="text-right font-mono text-sm text-gray-500">{item.seuil_min}</td>
                    <td>
                      {item.alerte ? (
                        <span className="badge badge-danger flex items-center gap-1">
                          <ArrowDown size={12} /> Bas
                        </span>
                      ) : (
                        <span className="badge badge-success flex items-center gap-1">
                          <ArrowUp size={12} /> OK
                        </span>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openLocationDialog(item)} className="btn-ghost px-2 py-1 text-accent-600">
                          Emplacement
                        </button>
                        <button onClick={() => openMovementDialog(item)} className="btn-ghost px-2 py-1 text-success-700">
                          Mouvement
                        </button>
                        <button onClick={() => openTransferDialog(item)} className="btn-ghost px-2 py-1 text-primary-600">
                          Transférer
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

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-700 flex items-center justify-center">
              <History size={20} />
            </div>
            <div>
              <h2 className="font-bold text-gray-900">Historique des mouvements</h2>
              <p className="text-xs text-gray-500">Dernières entrées, sorties et ajustements de stock.</p>
            </div>
          </div>

          <select value={movementType} onChange={(e) => setMovementType(e.target.value)} className="input w-full md:w-48">
            <option value="ALL">Tous les types</option>
            <option value="ENTREE">Entrées</option>
            <option value="SORTIE">Sorties</option>
            <option value="AJUSTEMENT">Ajustements</option>
            <option value="TRANSFERT">Transferts</option>
          </select>
        </div>

        {historyLoading ? <LoadingSpinner /> : (
          <div className="table-container rounded-none border-0">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Produit</th>
                  <th>Dépôt</th>
                  <th>Lot/Série</th>
                  <th>Type</th>
                  <th className="text-right">Quantité</th>
                  <th className="text-right">Avant</th>
                  <th className="text-right">Après</th>
                  <th>Référence</th>
                </tr>
              </thead>
              <tbody>
                {mouvements.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="text-center py-8 text-gray-400">Aucun mouvement trouvé.</td>
                  </tr>
                ) : mouvements.map((mouvement) => (
                  <tr key={mouvement.id}>
                    <td className="text-sm text-gray-500 whitespace-nowrap">{formatDate(mouvement.created_at)}</td>
                    <td>
                      <div className="font-medium text-gray-900">{mouvement.produit_nom || `Produit #${mouvement.produit_id}`}</div>
                      <div className="text-xs text-gray-400">{mouvement.produit_reference || '—'}</div>
                    </td>
                    <td className="text-sm text-gray-600">{mouvement.depot_nom || '—'}</td>
                    <td className="text-sm text-gray-600">{mouvement.numero_lot || mouvement.numero_serie || '—'}</td>
                    <td><span className={cn('badge', movementBadge(mouvement.type))}>{mouvement.type}</span></td>
                    <td className="text-right font-semibold tabular-nums">{mouvement.quantite}</td>
                    <td className="text-right text-gray-500 tabular-nums">{mouvement.stock_avant}</td>
                    <td className="text-right font-medium tabular-nums">{mouvement.stock_apres}</td>
                    <td className="text-sm text-gray-500">{mouvement.reference_document || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showTransferDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4">
          <form onSubmit={handleTransferSubmit} className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Transfert entre dépôts</h2>
                <p className="text-sm text-gray-500">Déplacez une quantité d’un dépôt vers un autre.</p>
              </div>
              <button type="button" onClick={() => setShowTransferDialog(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="label">Produit</label>
                <select
                  value={transferForm.produit_id}
                  onChange={(event) => setTransferForm((previous) => ({ ...previous, produit_id: event.target.value, lot_id: '' }))}
                  className="input"
                >
                  <option value="">Sélectionner un produit</option>
                  {stockData.map((item) => (
                    <option key={item.produit_id} value={item.produit_id}>
                      {item.reference} - {item.nom}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Dépôt source</label>
                <select
                  value={transferForm.depot_source_id}
                  onChange={(event) => setTransferForm((previous) => ({ ...previous, depot_source_id: event.target.value, lot_id: '', emplacement_source_id: '' }))}
                  className="input"
                >
                  <option value="">Sélectionner</option>
                  {depots.map((depot) => (
                    <option key={depot.id} value={depot.id}>{depot.nom}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Dépôt destination</label>
                <select
                  value={transferForm.depot_destination_id}
                  onChange={(event) => setTransferForm((previous) => ({ ...previous, depot_destination_id: event.target.value, emplacement_destination_id: '' }))}
                  className="input"
                >
                  <option value="">Sélectionner</option>
                  {depots.map((depot) => (
                    <option key={depot.id} value={depot.id}>{depot.nom}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Lot / série source</label>
                <select
                  value={transferForm.lot_id}
                  onChange={(event) => {
                    const lot = transferLotOptions.find((item) => String(item.id) === String(event.target.value));
                    setTransferForm((previous) => ({
                      ...previous,
                      lot_id: event.target.value,
                      emplacement_source_id: lot?.emplacement_id ? String(lot.emplacement_id) : previous.emplacement_source_id,
                    }));
                  }}
                  className="input"
                >
                  <option value="">Aucun lot</option>
                  {transferLotOptions.map((lot) => (
                    <option key={lot.id} value={lot.id}>{lot.numero_lot || lot.numero_serie} - Qté {lot.quantite}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Emplacement source</label>
                <select
                  value={transferForm.emplacement_source_id}
                  onChange={(event) => setTransferForm((previous) => ({ ...previous, emplacement_source_id: event.target.value }))}
                  className="input"
                >
                  <option value="">Aucun</option>
                  {transferSourceEmplacements.map((item) => <option key={item.id} value={item.id}>{item.code} - {item.nom}</option>)}
                </select>
              </div>

              <div>
                <label className="label">Emplacement destination</label>
                <select
                  value={transferForm.emplacement_destination_id}
                  onChange={(event) => setTransferForm((previous) => ({ ...previous, emplacement_destination_id: event.target.value }))}
                  className="input"
                >
                  <option value="">Aucun</option>
                  {transferDestinationEmplacements.map((item) => <option key={item.id} value={item.id}>{item.code} - {item.nom}</option>)}
                </select>
              </div>

              <div>
                <label className="label">Quantité</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={transferForm.quantite}
                  onChange={(event) => setTransferForm((previous) => ({ ...previous, quantite: event.target.value }))}
                  className="input"
                />
                {selectedTransferProduct && (
                  <p className="mt-1 text-xs text-gray-500">Stock affiché: {selectedTransferProduct.disponible}</p>
                )}
              </div>

              <div>
                <label className="label">Référence document</label>
                <div className="flex gap-2">
                  <input
                    value={transferForm.reference_document}
                    onChange={(event) => setTransferForm((previous) => ({ ...previous, reference_document: event.target.value }))}
                    className="input"
                    placeholder="Ex: TR-2026-0001"
                  />
                  <button
                    type="button"
                    onClick={generateTransferReference}
                    className="btn-secondary"
                    title="Générer une référence document"
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-200 px-5 py-4">
              <button type="button" onClick={() => setShowTransferDialog(false)} className="btn-secondary" disabled={transferSaving}>Annuler</button>
              <button type="submit" className="btn-primary" disabled={transferSaving}>
                <ArrowLeftRight size={16} /> Valider le transfert
              </button>
            </div>
          </form>
        </div>
      )}

      {showMovementDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4">
          <form onSubmit={handleMovementSubmit} className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Entrée / Sortie stock</h2>
                <p className="text-sm text-gray-500">Choisissez un lot/série pour synchroniser sa quantité.</p>
              </div>
              <button type="button" onClick={() => setShowMovementDialog(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
              <div>
                <label className="label">Type</label>
                <select value={movementForm.type} onChange={(event) => setMovementForm((prev) => ({ ...prev, type: event.target.value, lot_id: '' }))} className="input">
                  <option value="ENTREE">Entrée</option>
                  <option value="SORTIE">Sortie</option>
                </select>
              </div>
              <div>
                <label className="label">Quantité</label>
                <input type="number" min="0.01" step="0.01" value={movementForm.quantite} onChange={(event) => setMovementForm((prev) => ({ ...prev, quantite: event.target.value }))} className="input" />
              </div>
              <div className="md:col-span-2">
                <label className="label">Produit</label>
                <select value={movementForm.produit_id} onChange={(event) => setMovementForm((prev) => ({ ...prev, produit_id: event.target.value, lot_id: '' }))} className="input">
                  <option value="">Sélectionner un produit</option>
                  {stockData.map((item) => <option key={`${item.produit_id}-${item.depot_id}`} value={item.produit_id}>{item.reference} - {item.nom}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Dépôt</label>
                <select value={movementForm.depot_id} onChange={(event) => setMovementForm((prev) => ({ ...prev, depot_id: event.target.value, lot_id: '' }))} className="input">
                  <option value="">Sélectionner</option>
                  {depots.map((depot) => <option key={depot.id} value={depot.id}>{depot.nom}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Lot / série</label>
                <select value={movementForm.lot_id} onChange={(event) => setMovementForm((prev) => ({ ...prev, lot_id: event.target.value }))} className="input">
                  <option value="">Aucun lot</option>
                  {movementLotOptions.map((lot) => (
                    <option key={lot.id} value={lot.id}>{lot.numero_lot || lot.numero_serie} - Qté {lot.quantite}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="label">Référence document</label>
                <div className="flex gap-2">
                  <input value={movementForm.reference_document} onChange={(event) => setMovementForm((prev) => ({ ...prev, reference_document: event.target.value }))} className="input" placeholder="Ex: ST-E-2026-0001" />
                  <button type="button" onClick={generateMovementReference} className="btn-secondary"><RefreshCw size={16} /></button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-200 px-5 py-4">
              <button type="button" onClick={() => setShowMovementDialog(false)} className="btn-secondary" disabled={movementSaving}>Annuler</button>
              <button type="submit" className="btn-primary" disabled={movementSaving}>
                <TrendingUp size={16} /> {movementSaving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showLocationDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4">
          <form onSubmit={handleLocationSubmit} className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Affecter un emplacement</h2>
                <p className="text-sm text-gray-500">{locationForm.produit_nom || 'Produit sélectionné'}</p>
              </div>
              <button type="button" onClick={() => setShowLocationDialog(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="label">Dépôt</label>
                <select value={locationForm.depot_id} onChange={(event) => setLocationForm((prev) => ({ ...prev, depot_id: event.target.value, emplacement_id: '' }))} className="input">
                  <option value="">Sélectionner...</option>
                  {depots.map((depot) => <option key={depot.id} value={depot.id}>{depot.nom}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Emplacement</label>
                <select value={locationForm.emplacement_id} onChange={(event) => setLocationForm((prev) => ({ ...prev, emplacement_id: event.target.value }))} className="input">
                  <option value="">Aucun emplacement</option>
                  {locationOptions.map((item) => <option key={item.id} value={item.id}>{item.code} - {item.nom}</option>)}
                </select>
                {locationForm.depot_id && locationOptions.length === 0 && (
                  <p className="mt-2 flex items-center gap-1 text-xs text-warning-700">
                    <MapPin size={13} /> Aucun emplacement actif pour ce dépôt.
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-200 px-5 py-4">
              <button type="button" onClick={() => setShowLocationDialog(false)} className="btn-secondary" disabled={locationSaving}>Annuler</button>
              <button type="submit" className="btn-primary" disabled={locationSaving}>
                <MapPin size={16} /> {locationSaving ? 'Enregistrement...' : 'Affecter'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
