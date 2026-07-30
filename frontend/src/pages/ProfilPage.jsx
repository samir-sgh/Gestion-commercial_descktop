import { useEffect, useState } from 'react';
import { Mail, Shield, User, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../store/authStore';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { getUserById } from '../api/users';

export default function ProfilPage() {
  const { user, updateProfile, setCurrentUser } = useAuthStore();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    prenom: '',
    nom: '',
    email: '',
  });

  useEffect(() => {
    if (user) {
      setForm({
        prenom: user.prenom || '',
        nom: user.nom || '',
        email: user.email || '',
      });
    }
  }, [user]);

  useEffect(() => {
    const refreshUser = async () => {
      if (!user?.id) return;

      try {
        const res = await getUserById(user.id);
        const freshUser = res?.data || res;
        if (freshUser?.id) {
          setCurrentUser(freshUser);
        }
      } catch (error) {
        console.error(error);
      }
    };

    refreshUser();
  }, [user?.id, setCurrentUser]);

  const initials = `${user?.prenom?.[0] || ''}${user?.nom?.[0] || ''}`.toUpperCase() || 'U';

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.prenom.trim() || !form.nom.trim() || !form.email.trim()) {
      toast.error('Veuillez remplir tous les champs obligatoires.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        id: user.id,
        prenom: form.prenom.trim(),
        nom: form.nom.trim(),
        email: form.email.trim(),
      });
      toast.success('Profil mis à jour.');
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors de la mise à jour du profil.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Mon profil</h1>
        <p className="text-sm text-gray-500 mt-1">Consultez et mettez à jour vos informations personnelles.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[340px_1fr] gap-6">
        <div className="card p-6">
          <div className="flex flex-col items-center text-center">
            <div className="w-24 h-24 rounded-3xl bg-primary-600 text-white flex items-center justify-center text-3xl font-bold shadow-sm">
              {initials}
            </div>
            <h2 className="mt-4 text-xl font-bold text-gray-900">{user.prenom} {user.nom}</h2>
            <p className="text-sm text-gray-500">{user.email}</p>
            <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary-50 px-3 py-1 text-sm font-semibold text-primary-700">
              <Shield size={15} />
              {user.role || 'Utilisateur'}
            </span>
          </div>

          <div className="mt-6 space-y-3 border-t border-gray-100 pt-5 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-gray-500">Statut</span>
              <span className="font-semibold text-success-700">Actif</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-gray-500">Identifiant</span>
              <span className="font-semibold text-gray-800">#{user.id}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 space-y-5">
          <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
            <div className="w-10 h-10 rounded-xl bg-accent-50 text-accent-700 flex items-center justify-center">
              <User size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Informations du compte</h2>
              <p className="text-sm text-gray-500">Ces informations apparaissent dans l'application.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label">Prénom</label>
              <input name="prenom" value={form.prenom} onChange={handleChange} className="input" />
            </div>
            <div>
              <label className="label">Nom</label>
              <input name="nom" value={form.nom} onChange={handleChange} className="input" />
            </div>
          </div>

          <div>
            <label className="label">Email</label>
            <div className="relative">
              <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input name="email" type="email" value={form.email} onChange={handleChange} className="input pl-10" />
            </div>
          </div>

          <div>
            <label className="label">Rôle</label>
            <input value={user.role || ''} disabled className="input bg-gray-50 text-gray-500" />
          </div>

          <div className="flex justify-end border-t border-gray-100 pt-5">
            <button type="submit" disabled={saving} className="btn btn-primary min-w-[160px]">
              {saving ? <LoadingSpinner size={18} className="border-t-white" /> : <><Save size={18} /> Enregistrer</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
