import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FileText, Search, Filter, Plus, Eye,
  ChevronLeft, ChevronRight, X, Clock, CheckCircle, Truck
} from 'lucide-react';
import bonsCommandeApi from '../api/bonsCommande';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import StatusBadge from '../components/shared/StatusBadge';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';
import { formatMontant } from '../utils/formatters';

export default function BonsCommandePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [bcList, setBcList] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [filters, setFilters] = useState({
    statut: searchParams.get('statut') || '',
  });
  const [showFilters, setShowFilters] = useState(false);

  const fetchBonsCommande = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      if (filters.statut) params.statut = filters.statut;

      const { data: res } = await bonsCommandeApi.getAll(params);
      setBcList(res.data);
      setPagination(res.pagination);
    } catch (error) {
      toast.error('Erreur lors du chargement des bons de commande');
    } finally {
      setLoading(false);
    }
  }, [search, filters]);

  useEffect(() => {
    fetchBonsCommande(parseInt(searchParams.get('page')) || 1);
  }, [fetchBonsCommande, searchParams]);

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
          <h1 className="text-2xl font-bold text-gray-900">Bons de Commande (Achats)</h1>
          <p className="text-gray-500 text-sm mt-1">{pagination.total} commande{pagination.total > 1 ? 's' : ''}</p>
        </div>
        <Link to="/bons-commande/new" className="btn-primary bg-indigo-600 hover:bg-indigo-700">
          <Plus size={16} /> Nouvelle Commande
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
              className="input pl-11 focus:border-indigo-500 focus:ring-indigo-500"
            />
          </form>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn('btn-secondary', showFilters && 'bg-indigo-50 border-indigo-300')}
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
              <option value="BROUILLON">Brouillon</option>
              <option value="A_VALIDER">À valider</option>
              <option value="VALIDE">Validé</option>
              <option value="ENVOYE">Envoyé</option>
              <option value="PARTIELLEMENT_RECU">Partiellement Reçu</option>
              <option value="RECU">Reçu Totalement</option>
              <option value="ANNULE">Annulé</option>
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
      {loading ? <LoadingSpinner /> : bcList.length === 0 ? (
        <div className="card p-12 text-center">
          <FileText size={48} className="mx-auto text-gray-300 mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Aucun bon de commande trouvé</h3>
          <p className="text-gray-500 text-sm mb-4">
            {search ? 'Modifiez votre recherche' : 'Commencez par créer votre première commande d\'achat'}
          </p>
          {!search && <Link to="/bons-commande/new" className="btn-primary bg-indigo-600 hover:bg-indigo-700"><Plus size={16} /> Créer une commande</Link>}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>N° Commande</th>
                  <th>Article</th>
                  <th>Fournisseur</th>
                  <th>Émission</th>
                  <th>Livraison Prévue</th>
                  <th className="text-right">Total HT</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bcList.map(bc => (
                  <tr key={bc.id} className="group">
                    <td>
                      <Link to={`/bons-commande/${bc.id}`} className="font-mono text-sm font-semibold text-indigo-700 hover:text-indigo-800 transition-colors">
                        {bc.numero}
                      </Link>
                    </td>
                    <td className="text-sm text-gray-700">
                      {bc.article_principal || '—'}
                    </td>
                    <td>
                      <Link to={`/fournisseurs/${bc.fournisseur?.id || bc.fournisseur_id}`} className="text-sm font-medium text-gray-900 hover:text-indigo-600 transition-colors">
                        {bc.fournisseur?.nom || `Fournisseur #${bc.fournisseur_id}`}
                      </Link>
                    </td>
                    <td className="text-sm text-gray-500">{formatDate(bc.date_emission)}</td>
                    <td className="text-sm text-gray-500">
                      <span className={new Date() > new Date(bc.date_livraison_prevue) && (bc.statut === 'ENVOYE' || bc.statut === 'PARTIELLEMENT_RECU') ? 'text-danger-600 font-medium' : ''}>
                        {formatDate(bc.date_livraison_prevue)}
                      </span>
                    </td>
                    <td className="text-right font-mono font-semibold text-gray-900">
                      {formatMontant(bc.total_ht)}
                    </td>
                    <td><StatusBadge status={bc.statut} /></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/bons-commande/${bc.id}`} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-indigo-600 transition-colors" title="Voir les détails">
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
