import { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, FileText, PackageCheck, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import facturesApi from '../api/factures';
import { stockLotsApi } from '../api/produits';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import StatusBadge from '../components/shared/StatusBadge';

const formatDate = (value) => {
  if (!value) return '-';
  return new Intl.DateTimeFormat('fr-FR').format(new Date(value));
};

const buildPickingPlan = (facture, lots) => {
  if (!facture?.lignes?.length) return [];

  return facture.lignes.map((ligne) => {
    const availableLots = lots
      .filter((lot) => Number(lot.produit_id) === Number(ligne.produit_id) && Number(lot.quantite || 0) > 0)
      .sort((a, b) => {
        if (!a.date_expiration && !b.date_expiration) return 0;
        if (!a.date_expiration) return 1;
        if (!b.date_expiration) return -1;
        return new Date(a.date_expiration) - new Date(b.date_expiration);
      });

    let remaining = Number(ligne.quantite || 0);
    const picks = [];

    for (const lot of availableLots) {
      if (remaining <= 0) break;
      const quantity = Math.min(remaining, Number(lot.quantite || 0));
      picks.push({ ...lot, quantity });
      remaining -= quantity;
    }

    return {
      ligne,
      picks,
      remaining,
      status: remaining <= 0 ? 'OK' : picks.length > 0 ? 'PARTIEL' : 'MANQUANT',
    };
  });
};

export default function PickingPage() {
  const [factures, setFactures] = useState([]);
  const [selectedFactureId, setSelectedFactureId] = useState('');
  const [facture, setFacture] = useState(null);
  const [lots, setLots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [search, setSearch] = useState('');

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [facturesRes, lotsRes] = await Promise.all([
        facturesApi.getAll({ page: 1, limit: 100 }),
        stockLotsApi.getLots({ statut: 'ACTIF' }),
      ]);
      setFactures(facturesRes?.data?.data || []);
      setLots(lotsRes?.data || []);
    } catch (error) {
      toast.error('Erreur lors du chargement du picking');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadFacture = async (id) => {
    if (!id) {
      setFacture(null);
      return;
    }

    setDetailLoading(true);
    try {
      const response = await facturesApi.getById(id);
      setFacture(response?.data || null);
    } catch (error) {
      toast.error('Erreur lors du chargement de la facture');
      setFacture(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const filteredFactures = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return factures;
    return factures.filter((item) => item.numero?.toLowerCase().includes(query));
  }, [factures, search]);

  const pickingPlan = useMemo(() => buildPickingPlan(facture, lots), [facture, lots]);
  const summary = useMemo(() => pickingPlan.reduce((result, item) => {
    result.total += 1;
    if (item.status === 'OK') result.ok += 1;
    if (item.status === 'PARTIEL') result.partial += 1;
    if (item.status === 'MANQUANT') result.missing += 1;
    return result;
  }, { total: 0, ok: 0, partial: 0, missing: 0 }), [pickingPlan]);

  const handleSelectFacture = async (id) => {
    setSelectedFactureId(id);
    await loadFacture(id);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Picking / préparation</h1>
          <p className="mt-1 text-sm text-gray-500">Préparez les produits à prendre par lot, emplacement et date d’expiration.</p>
        </div>
        <button onClick={loadInitialData} className="btn-secondary">
          <PackageCheck size={16} /> Actualiser
        </button>
      </div>

      {loading ? <LoadingSpinner /> : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_1fr]">
          <div className="card overflow-hidden">
            <div className="border-b border-gray-100 p-4">
              <h2 className="font-bold text-gray-900">Factures à préparer</h2>
              <div className="relative mt-3">
                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} className="input pl-11" placeholder="Rechercher facture" />
              </div>
            </div>
            <div className="max-h-[620px] overflow-y-auto custom-scrollbar divide-y divide-gray-100">
              {filteredFactures.length === 0 ? (
                <div className="p-8 text-center text-sm text-gray-500">Aucune facture trouvée.</div>
              ) : filteredFactures.map((item) => (
                <button key={item.id} onClick={() => handleSelectFacture(String(item.id))} className={`block w-full p-4 text-left hover:bg-gray-50 ${String(item.id) === selectedFactureId ? 'bg-primary-50' : ''}`}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-gray-900">{item.numero}</p>
                    <StatusBadge status={item.statut} />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{formatDate(item.date_emission)}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {!facture ? (
              <div className="card p-12 text-center">
                <ClipboardCheck size={48} className="mx-auto mb-4 text-gray-300" />
                <h3 className="mb-2 text-lg font-semibold text-gray-700">Sélectionnez une facture</h3>
                <p className="text-sm text-gray-500">La liste de préparation sera calculée depuis les lots disponibles.</p>
              </div>
            ) : detailLoading ? <LoadingSpinner /> : (
              <>
                <div className="card p-5">
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                        <FileText size={20} />
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-gray-900">{facture.numero}</h2>
                        <p className="text-sm text-gray-500">{facture.lignes?.length || 0} ligne(s) à préparer</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-center text-sm">
                      <div className="rounded-xl bg-gray-50 p-3"><p className="font-bold">{summary.total}</p><p className="text-gray-500">Lignes</p></div>
                      <div className="rounded-xl bg-success-50 p-3 text-success-700"><p className="font-bold">{summary.ok}</p><p>OK</p></div>
                      <div className="rounded-xl bg-warning-50 p-3 text-warning-700"><p className="font-bold">{summary.partial}</p><p>Partiel</p></div>
                      <div className="rounded-xl bg-danger-50 p-3 text-danger-700"><p className="font-bold">{summary.missing}</p><p>Manquant</p></div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  {pickingPlan.map((item) => (
                    <div key={item.ligne.id} className="card overflow-hidden">
                      <div className="flex flex-col gap-3 border-b border-gray-100 bg-gray-50/60 p-4 md:flex-row md:items-center md:justify-between">
                        <div>
                          <h3 className="font-bold text-gray-900">{item.ligne.description}</h3>
                          <p className="text-sm text-gray-500">Quantité demandée: {item.ligne.quantite}</p>
                        </div>
                        <span className={`badge ${item.status === 'OK' ? 'badge-success' : item.status === 'PARTIEL' ? 'badge-warning' : 'badge-danger'}`}>{item.status}</span>
                      </div>

                      <div className="table-container rounded-none border-0">
                        <table className="table">
                          <thead>
                            <tr>
                              <th>Lot/Série</th>
                              <th>Dépôt</th>
                              <th>Emplacement</th>
                              <th>Expiration</th>
                              <th className="text-right">Disponible</th>
                              <th className="text-right">À prendre</th>
                            </tr>
                          </thead>
                          <tbody>
                            {item.picks.length === 0 ? (
                              <tr>
                                <td colSpan="6" className="py-6 text-center text-danger-500">Aucun lot disponible pour ce produit.</td>
                              </tr>
                            ) : item.picks.map((pick) => (
                              <tr key={`${item.ligne.id}-${pick.id}`}>
                                <td className="font-mono text-sm">{pick.numero_lot || pick.numero_serie}</td>
                                <td>{pick.depot_nom || '-'}</td>
                                <td>{pick.emplacement_code ? `${pick.emplacement_code} - ${pick.emplacement_nom}` : '-'}</td>
                                <td>{formatDate(pick.date_expiration)}</td>
                                <td className="text-right font-mono">{pick.quantite}</td>
                                <td className="text-right font-bold text-primary-700">{pick.quantity}</td>
                              </tr>
                            ))}
                            {item.remaining > 0 && item.picks.length > 0 && (
                              <tr>
                                <td colSpan="6" className="py-3 text-right font-semibold text-danger-600">Reste manquant: {item.remaining}</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
