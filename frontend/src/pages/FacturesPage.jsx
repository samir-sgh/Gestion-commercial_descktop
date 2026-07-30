import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FileText, Search, Filter, Eye, CheckCircle,
  X, AlertTriangle, ArrowRight
} from 'lucide-react';
import facturesApi from '../api/factures';
import ActionBar from '../components/shell/ActionBar';
import StatusBadge from '../components/shared/StatusBadge';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';
import { formatMontant } from '../utils/formatters';
import { formatClientName } from '../utils/clientName';

export default function FacturesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [facturesList, setFacturesList] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [filters, setFilters] = useState({
    statut: searchParams.get('statut') || '',
    impayee: searchParams.get('impayee') === 'true' || false
  });
  const [showFilters, setShowFilters] = useState(false);

  const fetchFactures = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      if (filters.statut) params.statut = filters.statut;
      if (filters.impayee) params.impayee = true;

      const { data: res } = await facturesApi.getAll(params);
      setFacturesList(res.data);
      setPagination(res.pagination);
    } catch (error) {
      toast.error('Erreur lors du chargement des factures');
    } finally {
      setLoading(false);
    }
  }, [search, filters]);

  useEffect(() => {
    fetchFactures(parseInt(searchParams.get('page')) || 1);
  }, [fetchFactures, searchParams]);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams);
    if (search) params.set('search', search); else params.delete('search');
    params.set('page', '1');
    setSearchParams(params);
  };

  const handleFilterChange = (key, value) => {
    setFilters(f => ({ ...f, [key]: value }));
  };

  const goToPage = (page) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', page);
    setSearchParams(params);
  };

  
  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Intl.DateTimeFormat('fr-FR').format(new Date(dateStr));
  };

  return (
    <div className="space-y-6">
      <ActionBar
        title="Factures"
        subtitle={`${pagination.total} facture${pagination.total > 1 ? 's' : ''} trouvée${pagination.total > 1 ? 's' : ''}`}
        actions={[{ label: 'Créer manuellement', to: '/factures/new', primary: true }]}
      />

      {/* KPI Cards (Optional but good for Factures) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card p-5 border-l-4 border-l-accent-600 cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleFilterChange('impayee', false)}>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Total Encaissé (Mois)</h3>
              <p className="text-2xl font-bold text-gray-900">— DH</p>
          </div>
          <div className="card p-5 border-l-4 border-l-danger-500 cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleFilterChange('impayee', !filters.impayee)}>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Impayés Restants</h3>
              <p className="text-2xl font-bold text-danger-600 flex items-center gap-2">
                Filtrer <ArrowRight size={16} />
              </p>
          </div>
      </div>

      {/* Search & Filters */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <form onSubmit={handleSearch} className="flex-1 relative">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par N° facture..."
              className="input pl-11"
            />
          </form>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn('btn-secondary', showFilters && 'bg-accent-50 border-accent-300')}
          >
            <Filter size={16} /> Filtres
          </button>
        </div>
        
        {showFilters && (
          <div className="flex flex-wrap gap-3 mt-3 pt-3 border-t border-gray-100 animate-fade-in">
            <select
              value={filters.statut}
              onChange={(e) => handleFilterChange('statut', e.target.value)}
              className="input w-auto text-sm py-2"
            >
              <option value="">Tous les statuts</option>
              <option value="BROUILLON">Brouillon</option>
              <option value="ENVOYEE">Envoyée</option>
              <option value="PARTIELLEMENT_PAYEE">Partiellement Payée</option>
              <option value="PAYEE">Payée</option>
              <option value="ANNULEE">Annulée</option>
            </select>
            
            <label className="flex items-center gap-2 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-100">
                <input type="checkbox" checked={filters.impayee} onChange={(e) => handleFilterChange('impayee', e.target.checked)} className="rounded text-accent-600 focus:ring-accent-500" />
                <span className="text-sm font-medium text-gray-700">Impayées (Solde {'>'} 0)</span>
            </label>

            <button
              onClick={() => { setFilters({ statut: '', impayee: false }); setSearch(''); setSearchParams({ page: '1' }); }}
              className="btn-ghost btn-sm text-gray-500 ml-auto"
            >
              <X size={14} /> Réinitialiser
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      {loading ? <LoadingSpinner /> : facturesList.length === 0 ? (
        <div className="card p-12 text-center">
          <FileText size={48} className="mx-auto text-gray-300 mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Aucune facture trouvée</h3>
          <p className="text-gray-500 text-sm mb-4">
            Commencez par convertir un devis ou créez une facture libre.
          </p>
          <Link to="/devis" className="btn-secondary">Voir les Devis</Link>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>N° Facture</th>
                  <th>Client</th>
                  <th>Émission</th>
                  <th>Échéance</th>
                  <th className="text-right">Total TTC</th>
                  <th className="text-right">Reste à payer</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {facturesList.map(f => (
                  <tr key={f.id} className="group cursor-pointer hover:bg-gray-50" onClick={(e) => {
                      if (e.target.closest('a') || e.target.closest('button')) return;
                      document.getElementById(`link-${f.id}`).click();
                  }}>
                    <td>
                      <Link id={`link-${f.id}`} to={`/factures/${f.id}`} className="font-mono text-sm font-semibold text-accent-700 hover:text-accent-800">
                        {f.numero}
                      </Link>
                    </td>
                     <td>
                       {f.client?.id ? (
                         <Link to={`/clients/${f.client.id}`} className="text-sm font-medium text-gray-900 hover:underline">
                           {formatClientName(f.client, 'Client inconnu')}
                         </Link>
                       ) : (
                         <span className="text-sm font-medium text-gray-900">
                           {formatClientName(f.client, 'Client inconnu')}
                         </span>
                       )}
                     </td>
                    <td className="text-sm text-gray-500">{formatDate(f.date_emission)}</td>
                    <td className="text-sm text-gray-500">
                      <span className={new Date() > new Date(f.date_echeance) && parseFloat(f.solde_restant) > 0 ? 'text-danger-600 font-medium' : ''}>
                        {formatDate(f.date_echeance) || '-'}
                      </span>
                    </td>
                    <td className="text-right font-mono font-medium text-gray-700">
                      {formatMontant(f.total_ttc)}
                    </td>
                    <td className="text-right font-mono font-bold">
                        <span className={parseFloat(f.solde_restant) > 0 ? 'text-danger-600' : 'text-success-600'}>
                            {formatMontant(f.solde_restant)}
                        </span>
                    </td>
                    <td><StatusBadge status={f.statut} /></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/factures/${f.id}`} className="btn-ghost p-1.5 rounded-lg text-gray-500">
                          <Eye size={16} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex justify-between items-center p-4 border-t border-gray-100">
                <span className="text-sm text-gray-500">Page {pagination.page} sur {pagination.totalPages}</span>
                <div className="flex gap-2">
                    <button className="btn-secondary px-3 py-1" onClick={() => goToPage(pagination.page - 1)} disabled={pagination.page <= 1}>Précédent</button>
                    <button className="btn-secondary px-3 py-1" onClick={() => goToPage(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages}>Suivant</button>
                </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
