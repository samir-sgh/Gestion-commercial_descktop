import { useEffect, useState } from 'react';
import { Plus, MapPin, Phone, User, Warehouse, X } from 'lucide-react';
import referentielApi from '../api/referentiel';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import toast from 'react-hot-toast';

const emptyForm = {
  nom: '',
  adresse: '',
  telephone: '',
  responsable: '',
};

export default function DepotsPage() {
  const [depots, setDepots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);

  const loadDepots = async () => {
    setLoading(true);
    try {
      const data = await referentielApi.getDepots();
      setDepots(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error('Erreur lors du chargement des dépôts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepots();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.nom.trim()) {
      toast.error('Le nom du dépôt est obligatoire');
      return;
    }

    setSaving(true);
    try {
      await referentielApi.createDepot(form);
      toast.success('Dépôt créé avec succès');
      setForm(emptyForm);
      setShowForm(false);
      await loadDepots();
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors de la création du dépôt');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dépôts</h1>
          <p className="mt-1 text-sm text-gray-500">Créez et consultez les dépôts utilisés par les produits et le stock.</p>
        </div>
        <button onClick={() => setShowForm(true)} className="btn-primary">
          <Plus size={16} /> Ajouter dépôt
        </button>
      </div>

      {loading ? <LoadingSpinner /> : depots.length === 0 ? (
        <div className="card p-12 text-center">
          <Warehouse size={48} className="mx-auto mb-4 text-gray-300" />
          <h3 className="mb-2 text-lg font-semibold text-gray-700">Aucun dépôt créé</h3>
          <p className="mb-4 text-sm text-gray-500">Commencez par ajouter votre premier dépôt.</p>
          <button onClick={() => setShowForm(true)} className="btn-primary mx-auto">
            <Plus size={16} /> Ajouter dépôt
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {depots.map((depot) => (
            <div key={depot.id} className="card p-5 min-h-[190px]">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <Warehouse size={22} />
                </div>
                <span className="badge bg-success-50 text-success-700">Actif</span>
              </div>
              <h3 className="text-xl font-bold text-gray-900">{depot.nom}</h3>
              <div className="mt-4 space-y-2 text-sm text-gray-600">
                <p className="flex items-start gap-2"><MapPin size={15} className="mt-0.5 text-gray-400" /> {depot.adresse || 'Adresse non renseignée'}</p>
                <p className="flex items-center gap-2"><Phone size={15} className="text-gray-400" /> {depot.telephone || 'Téléphone non renseigné'}</p>
                <p className="flex items-center gap-2"><User size={15} className="text-gray-400" /> {depot.responsable || 'Responsable non renseigné'}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Ajouter dépôt</h2>
                <p className="text-sm text-gray-500">Créez un dépôt disponible pour les produits et le stock.</p>
              </div>
              <button type="button" onClick={() => setShowForm(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="label">Nom <span className="text-danger-500">*</span></label>
                <input value={form.nom} onChange={(event) => setForm((prev) => ({ ...prev, nom: event.target.value }))} className="input" placeholder="Ex: Dépôt central" />
              </div>
              <div className="md:col-span-2">
                <label className="label">Adresse</label>
                <textarea value={form.adresse} onChange={(event) => setForm((prev) => ({ ...prev, adresse: event.target.value }))} className="input min-h-[80px]" />
              </div>
              <div>
                <label className="label">Téléphone</label>
                <input value={form.telephone} onChange={(event) => setForm((prev) => ({ ...prev, telephone: event.target.value }))} className="input" placeholder="+212 6 00 00 00 00" />
              </div>
              <div>
                <label className="label">Responsable</label>
                <input value={form.responsable} onChange={(event) => setForm((prev) => ({ ...prev, responsable: event.target.value }))} className="input" />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-200 px-5 py-4">
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary" disabled={saving}>Annuler</button>
              <button type="submit" disabled={saving} className="btn-primary">
                <Plus size={16} /> {saving ? 'Création...' : 'Créer le dépôt'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
