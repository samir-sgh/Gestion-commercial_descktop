import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Users, Search, Filter, Plus, Edit, Trash2, Building2, User, Eye
} from 'lucide-react';
import fournisseursApi from '../api/fournisseurs';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import ConfirmDialog from '../components/shared/ConfirmDialog';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';

export default function FournisseursPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [fournisseurs, setFournisseurs] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [dialogConfig, setDialogConfig] = useState(null);

  const fetchFournisseurs = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = { page, limit: 12 };
      if (search) params.search = search;
      
      const { data: res } = await fournisseursApi.getAll(params);
      setFournisseurs(res.data);
      setPagination(res.pagination);
    } catch (error) {
      toast.error('Erreur lors du chargement des fournisseurs');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchFournisseurs(parseInt(searchParams.get('page')) || 1);
  }, [fetchFournisseurs, searchParams]);

  const handleSearch = (e) => {
    e.preventDefault();
    setSearchParams({ search, page: '1' });
  };

  const goToPage = (page) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', page);
    setSearchParams(params);
  };

  // Temporarily mapped to disable/delete logic
  const handleDelete = async (id) => {
    try {
      await fournisseursApi.delete(id);
      toast.success('Fournisseur supprimé');
      fetchFournisseurs(pagination.page);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors de la suppression');
    } finally {
      setDialogConfig(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Fournisseurs</h1>
          <p className="text-gray-500 text-sm mt-1">{pagination.total} partenaire{pagination.total > 1 ? 's' : ''}</p>
        </div>
        <Link to="/fournisseurs/new" className="btn-primary">
          <Plus size={16} /> Nouveau Fournisseur
        </Link>
      </div>

      {/* Search */}
      <div className="card p-4">
        <form onSubmit={handleSearch} className="relative">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom..."
            className="input pl-11"
          />
        </form>
      </div>

      {/* Grid */}
      {loading ? <LoadingSpinner /> : fournisseurs.length === 0 ? (
        <div className="card p-12 text-center">
          <Users size={48} className="mx-auto text-gray-300 mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Aucun fournisseur trouvé</h3>
          <p className="text-gray-500 text-sm mb-4">Commencez par ajouter votre premier partenaire.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {fournisseurs.map(f => (
            <div key={f.id} className={cn('card p-5 transition-colors group relative border-l-4', f.type === 'ENTREPRISE' ? 'border-l-indigo-500 bg-indigo-50/30 hover:border-indigo-300' : 'border-l-amber-500 bg-amber-50/30 hover:border-amber-300')}>
              <div className="flex justify-between items-start mb-4">
                 <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center', f.type === 'ENTREPRISE' ? 'bg-indigo-100 text-indigo-600' : 'bg-amber-100 text-amber-600')}>
                    {f.type === 'ENTREPRISE' ? <Building2 size={24} /> : <User size={24} />}
                  </div>
                 <div className="flex flex-col items-end gap-2">
                   <span className={cn('badge', f.type === 'ENTREPRISE' ? 'bg-indigo-100 text-indigo-700' : 'bg-amber-100 text-amber-700')}>
                     {f.type === 'ENTREPRISE' ? 'Entreprise' : 'Particulier'}
                   </span>
                   {!f.actif && <span className="badge bg-gray-100 text-gray-600">Inactif</span>}
                 </div>
              </div>

              <h3 className="text-lg font-semibold text-gray-900 mb-1 truncate">{f.nom}</h3>
              <p className="text-sm text-gray-500 truncate">{f.email || 'Pas d\'email renseigné'}</p>
              <p className="text-sm text-gray-500 mb-4">{f.telephone || 'Pas de téléphone'}</p>
              
              <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                  <div className="flex gap-2">
                     <Link to={`/fournisseurs/${f.id}`} className="text-gray-400 hover:text-accent-600 p-1.5 transition-colors" title="Voir détails">
                         <Eye size={16} />
                     </Link>
                     <Link to={`/fournisseurs/${f.id}/edit`} className="text-gray-400 hover:text-indigo-600 p-1.5 transition-colors" title="Modifier">
                         <Edit size={16} />
                     </Link>
                     <button 
                         onClick={() => setDialogConfig({ id: f.id, nom: f.nom })}
                         className="text-gray-400 hover:text-danger-600 p-1.5 transition-colors" 
                         title="Supprimer"
                     >
                         <Trash2 size={16} />
                     </button>
                  </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
         <div className="flex justify-between items-center bg-white rounded-xl shadow-sm border border-gray-100 p-4">
             <span className="text-sm text-gray-500">Page {pagination.page} sur {pagination.totalPages}</span>
             <div className="flex gap-2">
                 <button className="btn-secondary px-3 py-1" onClick={() => goToPage(pagination.page - 1)} disabled={pagination.page <= 1}>Précédent</button>
                 <button className="btn-secondary px-3 py-1" onClick={() => goToPage(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages}>Suivant</button>
             </div>
         </div>
      )}

      {dialogConfig && (
        <ConfirmDialog
          open={!!dialogConfig}
          onClose={() => setDialogConfig(null)}
          onConfirm={() => handleDelete(dialogConfig.id)}
          title="Supprimer le fournisseur"
          message={`Êtes-vous sûr de vouloir supprimer le fournisseur "${dialogConfig.nom}" ? Cette action risque d'être bloquée s'il a des commandes.`}
          confirmLabel="Supprimer"
        />
      )}
    </div>
  );
}
