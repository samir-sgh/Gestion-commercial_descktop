import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  FileText, Search, Filter, Plus, Eye,
  ChevronLeft, ChevronRight, X, Clock, CheckCircle, XCircle
} from 'lucide-react';
import devisApi from '../api/devis';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import StatusBadge, { DEVIS_STATUSES } from '../components/shared/StatusBadge';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';
import { formatMontant } from '../utils/formatters';

export default function DevisPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [devisList, setDevisList] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [filters, setFilters] = useState({
    statut: searchParams.get('statut') || '',
  });
  const [showFilters, setShowFilters] = useState(false);

  const getClientFullName = (client, fallbackId) => {
    if (!client) return `Client #${fallbackId}`;

    const fullName = [client.nom, client.prenom].filter(Boolean).join(' ').trim();
    return fullName || `Client #${fallbackId}`;
  };

  const fetchDevis = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      if (filters.statut) params.statut = filters.statut;

      const { data: res } = await devisApi.getAll(params);
      setDevisList(res.data);
      setPagination(res.pagination);
    } catch (error) {
      toast.error('Erreur lors du chargement des devis');
    } finally {
      setLoading(false);
    }
  }, [search, filters]);

  useEffect(() => {
    fetchDevis(parseInt(searchParams.get('page')) || 1);
  }, [fetchDevis, searchParams]);

  const handleSearch = (e) => {
    e.preventDefault();
    setSearchParams({ search, page: '1' });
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Devis</h1>
          <p className="text-gray-500 text-sm mt-1">{pagination.total} devis trouvé{pagination.total > 1 ? 's' : ''}</p>
        </div>
        <Link to="/devis/new" className="btn-primary">
          <Plus size={16} /> Nouveau devis
        </Link>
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
              placeholder="Rechercher par numéro N°..."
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
                onChange={(e) => setFilters(f => ({ ...f, statut: e.target.value }))}
                className="input w-auto text-sm py-2"
              >
                <option value="">Tous les statuts</option>
                {DEVIS_STATUSES.map((statut) => (
                  <option key={statut.value} value={statut.value}>{statut.label}</option>
                ))}
              </select>
            <button
              onClick={() => { setFilters({ statut: '' }); setSearch(''); setSearchParams({ page: '1' }); }}
              className="btn-ghost btn-sm text-gray-500"
            >
              <X size={14} /> Réinitialiser
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      {loading ? <LoadingSpinner /> : devisList.length === 0 ? (
        <div className="card p-12 text-center">
          <FileText size={48} className="mx-auto text-gray-300 mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Aucun devis trouvé</h3>
          <p className="text-gray-500 text-sm mb-4">
            {search ? 'Modifiez votre recherche' : 'Commencez par créer votre premier devis'}
          </p>
          {!search && <Link to="/devis/new" className="btn-primary"><Plus size={16} /> Créer un Devis</Link>}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>N° Devis</th>
                  <th>Client</th>
                  <th>Date</th>
                  <th>Validité</th>
                  <th className="text-right">Total TTC</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {devisList.map(devis => (
                  <tr key={devis.id} className="group">
                    <td>
                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/devis/${devis.id}`)}
                          className="text-left font-mono text-sm font-semibold text-accent-700 hover:text-accent-800 transition-colors"
                        >
                          {devis.numero}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/devis/${devis.id}`)}
                          className="text-left text-xs text-gray-500 hover:text-accent-600 transition-colors"
                        >
                          #{devis.id}
                        </button>
                      </div>
                    </td>
                    <td>
                      {devis.client?.id ? (
                        <Link to={`/clients/${devis.client.id}`} className="text-sm font-medium text-gray-900 hover:text-accent-600 transition-colors">
                          {getClientFullName(devis.client, devis.client_id)}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium text-gray-900">
                          {getClientFullName(devis.client, devis.client_id)}
                        </span>
                      )}
                    </td>
                    <td className="text-sm text-gray-500">{formatDate(devis.created_at)}</td>
                    <td className="text-sm text-gray-500">
                      <span className={new Date() > new Date(devis.date_validite) && devis.statut !== 'CONVERTI' && devis.statut !== 'ACCEPTE' ? 'text-danger-600 font-medium' : ''}>
                        {formatDate(devis.date_validite)}
                      </span>
                    </td>
                    <td className="text-right font-mono font-semibold text-gray-900">
                      {formatMontant(devis.total_ttc)}
                    </td>
                    <td><StatusBadge status={devis.statut} /></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/devis/${devis.id}`)}
                          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-accent-600 transition-colors"
                          title="Voir les détails"
                        >
                          <Eye size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
              <p className="text-sm text-gray-500">Page {pagination.page} / {pagination.totalPages}</p>
              <div className="flex items-center gap-1">
                <button onClick={() => goToPage(pagination.page - 1)} disabled={pagination.page <= 1} className="btn-ghost btn-sm"><ChevronLeft size={16} /></button>
                <button onClick={() => goToPage(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} className="btn-ghost btn-sm"><ChevronRight size={16} /></button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
