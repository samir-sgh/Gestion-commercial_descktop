import { useState, useEffect } from 'react';
import { UserPlus, Shield, Mail, Key, Trash2, Edit, Search } from 'lucide-react';
import useAuthStore from '../store/authStore';
import toast from 'react-hot-toast';
import { getUsers, createUser, updateUser, deleteUser } from '../api/users';
import UserModal from '../components/users/UserModal';

const ROLE_LABELS = {
  ADMIN: 'Administrateur',
  GESTIONNAIRE_COMMERCIAL: 'Gestionnaire Commercial',
  GESTIONNAIRE_STOCK: 'Gestionnaire Stock',
  COMPTABLE: 'Comptable',
  VENDEUR: 'Vendeur',
};

export default function UtilisateursPage() {
  const { user, setCurrentUser } = useAuthStore();
  const [utilisateurs, setUtilisateurs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await getUsers({ limit: 100 }); 
      setUtilisateurs(res?.data || []);
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors du chargement des utilisateurs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleOpenModal = (user = null) => {
    setUserToEdit(user);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setUserToEdit(null);
    setIsModalOpen(false);
  };

  const handleSubmit = async (formData) => {
    try {
      if (userToEdit) {
        // Enlever le mdp si vide
        const payload = { ...formData };
        if (!payload.password) {
          delete payload.password;
        }
        const res = await updateUser(userToEdit.id, payload);
        const updatedUser = res?.data || res;
        if (updatedUser?.id === user?.id) {
          setCurrentUser(updatedUser);
        }
        toast.success('Utilisateur mis à jour avec succès');
      } else {
        await createUser(formData);
        toast.success('Utilisateur créé avec succès');
      }
      handleCloseModal();
      fetchUsers();
    } catch (error) {
      const apiErr = error.response?.data;
      if (apiErr?.errors && Array.isArray(apiErr.errors) && apiErr.errors.length > 0) {
        apiErr.errors.forEach(err => toast.error(err.message || 'Erreur de validation'));
      } else {
        toast.error(apiErr?.message || error?.message || error?.toString?.() || 'Une erreur est survenue');
      }
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Êtes-vous sûr de vouloir désactiver cet utilisateur ?")) {
      try {
        await deleteUser(id);
        toast.success('Utilisateur désactivé avec succès');
        fetchUsers();
      } catch (error) {
        toast.error(error?.message || error?.toString?.() || 'Erreur lors de la suppression');
      }
    }
  };

  const filteredUsers = utilisateurs.filter(u => 
    (u.nom || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
    (u.prenom || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
    (u.email || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading && utilisateurs.length === 0) {
      return (
          <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
          </div>
      );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10 animate-fade-in">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Gestion des utilisateurs</h1>
                <p className="text-gray-500 text-sm mt-1">Gérez les accès à la plateforme (Administrateurs, Managers, Employés).</p>
            </div>
            <button onClick={() => handleOpenModal()} className="btn-primary flex items-center gap-2 shadow-sm shadow-primary-500/30">
                <UserPlus size={18} /> Nouvel utilisateur
            </button>
        </div>

        {/* Stats Rapides */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="card p-5 border-l-4 border-l-primary-500 hover:shadow-md transition-shadow">
               <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Total</h3>
               <p className="text-3xl font-bold text-gray-900 mt-2">{utilisateurs.length}</p>
            </div>
            <div className="card p-5 border-l-4 border-l-success-500 hover:shadow-md transition-shadow">
               <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Actifs</h3>
               <p className="text-3xl font-bold text-gray-900 mt-2">{utilisateurs.filter(u => u.actif).length}</p>
            </div>
            <div className="card p-5 border-l-4 border-l-purple-500 hover:shadow-md transition-shadow">
               <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Admin</h3>
               <p className="text-3xl font-bold text-gray-900 mt-2">{utilisateurs.filter(u => u.role === 'ADMIN').length}</p>
            </div>
        </div>

        {/* Tableau */}
        <div className="card p-0 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="relative w-full sm:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                    <input 
                      type="text" 
                      placeholder="Rechercher par nom ou email..." 
                      className="input pl-10 w-full" 
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead className="bg-gray-50 text-gray-500">
                        <tr>
                            <th className="px-6 py-4 font-medium uppercase text-xs tracking-wider">Identité</th>
                            <th className="px-6 py-4 font-medium uppercase text-xs tracking-wider">Rôle</th>
                            <th className="px-6 py-4 font-medium uppercase text-xs tracking-wider">Dernier accès</th>
                            <th className="px-6 py-4 font-medium uppercase text-xs tracking-wider">Statut</th>
                            <th className="px-6 py-4 font-medium uppercase text-xs tracking-wider text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                        {filteredUsers.map((u) => (
                            <tr key={u.id} className="hover:bg-primary-50/10 transition-colors group">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-4">
                                        <div className="h-10 w-10 shrink-0 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center uppercase">
                                            {u.prenom?.[0]}{u.nom?.[0]}
                                        </div>
                                        <div>
                                            <p className="font-semibold text-gray-900">{u.prenom} {u.nom}</p>
                                            <p className="text-gray-500 text-xs flex items-center gap-1 mt-0.5"><Mail size={12}/> {u.email}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${u.role === 'ADMIN' ? 'bg-purple-50 text-purple-700 border-purple-200' : u.role === 'GESTIONNAIRE_COMMERCIAL' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                                        <Shield size={12} /> {ROLE_LABELS[u.role] || u.role}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-gray-500 text-sm">
                                    {u.last_login ? new Date(u.last_login).toLocaleDateString('fr-FR') : '-'}
                                </td>
                                <td className="px-6 py-4">
                                    {u.actif 
                                       ? <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-success-500"></span><span className="text-gray-700 font-medium">Actif</span></span> 
                                       : <span className="inline-flex items-center gap-1.5 opacity-50"><span className="w-2 h-2 rounded-full bg-gray-400"></span><span className="text-gray-500">Inactif</span></span>
                                    }
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button onClick={() => handleOpenModal(u)} className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors" title="Modifier">
                                            <Edit size={16} />
                                        </button>
                                        <button onClick={() => handleDelete(u.id)} className="p-2 text-gray-400 hover:text-danger-600 hover:bg-danger-50 rounded-lg transition-colors" title="Désactiver l'utilisateur">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {filteredUsers.length === 0 && !loading && (
                  <div className="p-8 text-center text-gray-500">
                    Aucun utilisateur trouvé.
                  </div>
                )}
            </div>
        </div>

        {isModalOpen && (
          <UserModal 
             isOpen={isModalOpen}
             onClose={handleCloseModal}
             onSubmit={handleSubmit}
             userToEdit={userToEdit}
          />
        )}
    </div>
  );
}
