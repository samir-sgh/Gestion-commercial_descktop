import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, ArrowLeft, Loader2, Building2, User } from 'lucide-react';
import fournisseursApi from '../api/fournisseurs';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';

export default function FournisseurFormPage() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    nom: '', email: '', telephone: '', adresse: '', ville: '',
    type: 'PARTICULIER', ice: '', rc: '', delai_livraison: '', actif: true
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'type' && value === 'PARTICULIER' ? { ice: '', rc: '' } : {})
    }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const newErrors = {};
    if (!form.nom.trim()) newErrors.nom = 'Le nom est requis';
    
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      newErrors.email = 'Format d\'email invalide';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return toast.error('Veuillez corriger les erreurs');

    setSaving(true);
    try {
      const payload = {
        ...form,
        type: form.type || 'PARTICULIER',
        delai_livraison: form.delai_livraison ? parseInt(form.delai_livraison) : null
      };

      await fournisseursApi.create(payload);
      toast.success('Fournisseur ajouté avec succès');
      navigate('/fournisseurs');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors de la création');
      if (error.response?.data?.errors) {
        const backErrors = {};
        error.response.data.errors.forEach(err => {
          backErrors[err.field] = err.message;
        });
        setErrors(backErrors);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/fournisseurs')} className="btn-ghost p-2 rounded-lg"><ArrowLeft size={20} /></button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Nouveau Fournisseur</h1>
          <p className="text-gray-500 text-sm mt-0.5">Ajouter un nouveau partenaire d'achat</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card p-6 space-y-6">
          <h2 className="text-lg font-semibold text-gray-900 border-b border-gray-100 pb-2">Informations Générales</h2>

          <div className="flex flex-wrap gap-3">
            <label className={cn('flex items-center gap-2 rounded-xl border px-4 py-3 cursor-pointer transition-colors', form.type === 'ENTREPRISE' ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-gray-200 bg-white text-gray-700')}>
              <input type="radio" name="type" value="ENTREPRISE" checked={form.type === 'ENTREPRISE'} onChange={handleChange} className="accent-indigo-600" />
              <Building2 size={16} />
              <span className="font-medium">Entreprise</span>
            </label>
            <label className={cn('flex items-center gap-2 rounded-xl border px-4 py-3 cursor-pointer transition-colors', form.type !== 'ENTREPRISE' ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-gray-200 bg-white text-gray-700')}>
              <input type="radio" name="type" value="PARTICULIER" checked={form.type !== 'ENTREPRISE'} onChange={handleChange} className="accent-amber-600" />
              <User size={16} />
              <span className="font-medium">Particulier</span>
            </label>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1 md:col-span-2">
              <label className="label">Nom de l'entreprise / Particulier <span className="text-danger-500">*</span></label>
              <input type="text" name="nom" value={form.nom} onChange={handleChange} className={cn('input', errors.nom && 'input-error')} autoFocus />
              {errors.nom && <p className="mt-1 text-xs text-danger-500">{errors.nom}</p>}
            </div>

            <div className="space-y-1">
              <label className="label">Adresse Email</label>
              <input type="email" name="email" value={form.email} onChange={handleChange} className={cn('input', errors.email && 'input-error')} placeholder="contact@entreprise.com" />
              {errors.email && <p className="mt-1 text-xs text-danger-500">{errors.email}</p>}
            </div>

            <div className="space-y-1">
              <label className="label">Téléphone</label>
              <input type="tel" name="telephone" value={form.telephone} onChange={handleChange} className="input" placeholder="+212 6 00 00 00 00" />
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="label">Adresse postale</label>
              <textarea name="adresse" value={form.adresse} onChange={handleChange} className="input min-h-[80px]" />
            </div>

            <div className="space-y-1">
              <label className="label">Ville</label>
              <input type="text" name="ville" value={form.ville} onChange={handleChange} className="input" />
            </div>

            <div className="space-y-1">
              <label className="label">Délai de Livraison Standard (Jours)</label>
              <input type="number" min="0" name="delai_livraison" value={form.delai_livraison} onChange={handleChange} className="input" placeholder="Ex: 5" />
            </div>
          </div>
        </div>

        {form.type === 'ENTREPRISE' && (
          <div className="card p-6 space-y-6">
            <h2 className="text-lg font-semibold text-gray-900 border-b border-gray-100 pb-2">Informations Légales</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1">
                <label className="label">ICE</label>
                <input type="text" name="ice" value={form.ice} onChange={handleChange} className="input font-mono" />
              </div>
              <div className="space-y-1">
                <label className="label">Registre du Commerce (RC)</label>
                <input type="text" name="rc" value={form.rc} onChange={handleChange} className="input font-mono" />
              </div>
            </div>
          </div>
        )}

        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 flex justify-end gap-3 z-10 md:pl-64">
           {/* pl-64 to accommodate the sidebar if layout uses standard width mapping. */}
          <div className="w-full max-w-4xl mx-auto flex justify-end gap-3">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">Annuler</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? <><Loader2 size={16} className="animate-spin" /> Enregistrement...</> : <><Save size={16} /> Enregistrer le fournisseur</>}
            </button>
          </div>
        </div>

      </form>
    </div>
  );
}
