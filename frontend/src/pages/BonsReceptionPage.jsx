import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  PackageCheck, Search, Filter, Plus, Eye,
  ChevronLeft, ChevronRight, X
} from 'lucide-react';
import bonsReceptionApi from '../api/bonsReception';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import StatusBadge from '../components/shared/StatusBadge';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';

export default function BonsReceptionPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [brList, setBrList] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [filters, setFilters] = useState({
    fournisseur_id: searchParams.get('fournisseur_id') || '',
  });

  const fetchBonsReception = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      if (filters.fournisseur_id) params.fournisseur_id = filters.fournisseur_id;

      const { data: res } = await bonsReceptionApi.getAll(params);
      setBrList(res.data);
      setPagination(res.pagination);
    } catch (error) {
      toast.error('Erreur lors du chargement des bons de réception');
    } finally {
      setLoading(false);
    }
  }, [search, filters]);

  useEffect(() => {
    fetchBonsReception(parseInt(searchParams.get('page')) || 1);
  }, [fetchBonsReception, searchParams]);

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Bons de Réception</h1>
          <p className="text-gray-500 text-sm mt-1">{pagination.total} réception{pagination.total > 1 ? 's' : ''}</p>
        </div>
        <Link to="/receptions/new" className="btn-primary bg-emerald-600 hover:bg-emerald-700">
          <Plus size={16} /> Nouvelle Réception
        </Link>
      </div>

      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <form onSubmit={handleSearch} className="flex-1 relative">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par numéro N°..."
              className="input pl-11 focus:border-emerald-500 focus:ring-emerald-500"
            />
          </form>
        </div>
      </div>

      {loading ? <LoadingSpinner /> : brList.length === 0 ? (
        <div className="card p-12 text-center">
          <PackageCheck size={48} className="mx-auto text-gray-300 mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Aucun bon de réception trouvé</h3>
          <p className="text-gray-500 text-sm mb-4">
            {search ? 'Modifiez votre recherche' : 'Saisissez de nouveaux bons de réception pour alimenter le stock'}
          </p>
          {!search && <Link to="/receptions/new" className="btn-primary bg-emerald-600 hover:bg-emerald-700"><Plus size={16} /> Saisir Réception</Link>}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>N° Réception</th>
                  <th>Article</th>
                  <th>Fournisseur</th>
                  <th>Date Réception</th>
                  <th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {brList.map(br => (
                  <tr key={br.id} className="group">
                    <td>
                      <Link to={`/receptions/${br.id}`} className="font-mono text-sm font-semibold text-emerald-700 hover:text-emerald-800 transition-colors">
                        {br.numero}
                      </Link>
                    </td>
                    <td className="text-sm text-gray-700">
                      {br.article_principal || '—'}
                    </td>
                    <td>
                      <Link to={`/fournisseurs/${br.fournisseur?.id || br.fournisseur_id}`} className="text-sm font-medium text-gray-900 hover:text-emerald-600 transition-colors">
                        {br.fournisseur?.nom || `Fournisseur #${br.fournisseur_id}`}
                      </Link>
                    </td>
                    <td className="text-sm text-gray-500">{formatDate(br.date)}</td>
                    <td><StatusBadge status={br.statut} /></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/receptions/${br.id}`} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-emerald-600 transition-colors">
                          <Eye size={16} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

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
