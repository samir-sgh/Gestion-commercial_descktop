import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Save, ArrowLeft, Loader2, Plus, Trash2, PackageCheck } from 'lucide-react';
import bonsReceptionApi from '../api/bonsReception';
import bonsCommandeApi from '../api/bonsCommande';
import fournisseursApi from '../api/fournisseurs';
import { produitsApi } from '../api/produits';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';

export default function BonReceptionFormPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const bcId = searchParams.get('bc'); // If navigated from Bon de Commande

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [fournisseurs, setFournisseurs] = useState([]);
  const [produits, setProduits] = useState([]);
  const [bcPreloaded, setBcPreloaded] = useState(null);

  const [form, setForm] = useState({
    fournisseur_id: '',
    bon_commande_id: '',
    date: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const [lignes, setLignes] = useState([
    { id: 1, bon_commande_ligne_id: null, produit_id: '', description: '', quantite_attendue: 0, quantite_recue: 1, depot_id: null }
  ]);

  const [errors, setErrors] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [fournisseursRes, produitsRes] = await Promise.all([
          fournisseursApi.getAll({ limit: 100 }), 
          produitsApi.getAll({ limit: 100 })
        ]);
        setFournisseurs(fournisseursRes.data.data);
        setProduits(produitsRes.data.data);

        if (bcId) {
            const { data: bcsRes } = await bonsCommandeApi.getById(bcId);
            const bc = bcsRes;
            setBcPreloaded(bc);
            setForm(prev => ({
                ...prev,
                fournisseur_id: bc.fournisseur_id,
                bon_commande_id: bc.id,
            }));
            
            // Prefill from the command lines so the user can adjust received quantities.
            const prefilledLignes = bc.lignes.map(l => ({
                id: Date.now() + Math.random(),
                bon_commande_ligne_id: l.id,
                produit_id: l.produit_id,
                description: l.description,
                quantite_attendue: parseFloat(l.quantite_restante ?? l.quantite ?? 0),
                quantite_recue: parseFloat(l.quantite_restante ?? l.quantite ?? 0),
                depot_id: null 
            })).filter(l => l.quantite_attendue > 0);

            if(prefilledLignes.length > 0) setLignes(prefilledLignes);
        }
      } catch (err) {
        toast.error('Erreur lors du chargement des données');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [bcId]);

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const handleLigneChange = (id, field, value) => {
    setLignes(prev => prev.map(l => {
        if (l.id === id) {
            const updated = { ...l, [field]: value };
            if (field === 'produit_id' && value) {
                const p = produits.find(p => p.id.toString() === value.toString());
                if (p) updated.description = p.nom;
            }
            return updated;
        }
        return l;
    }));
  };

  const addLigne = () => {
    setLignes(prev => [
        ...prev, 
        { id: Date.now(), bon_commande_ligne_id: null, produit_id: '', description: '', quantite_attendue: 0, quantite_recue: 1, depot_id: null }
    ]);
  };

  const removeLigne = (id) => {
    if (lignes.length <= 1) return;
    setLignes(prev => prev.filter(l => l.id !== id));
  };

  const validate = () => {
    const err = {};
    if (!form.fournisseur_id) err.fournisseur_id = 'Le fournisseur est requis';
    
    const lignesErr = [];
    let hasLigneErr = false;
    lignes.forEach((l, i) => {
        const errL = {};
        if (!l.produit_id) { errL.produit_id = 'Requis pour MAJ Stock'; hasLigneErr = true; }
        if (!l.description?.trim()) { errL.description = 'Requis'; hasLigneErr = true; }
        if (!l.quantite_recue || l.quantite_recue <= 0) { errL.quantite_recue = '>0 req.'; hasLigneErr = true; }
        if (bcPreloaded && Number(l.quantite_recue || 0) > Number(l.quantite_attendue || 0)) { errL.quantite_recue = 'Supérieur au reliquat'; hasLigneErr = true; }
        lignesErr[i] = errL;
    });

    if (hasLigneErr) err.lignes = lignesErr;
    setErrors(err);
    return Object.keys(err).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return toast.error('Veuillez corriger les erreurs');

    setSaving(true);
    try {
      const payload = {
        ...form,
        fournisseur_id: parseInt(form.fournisseur_id),
        bon_commande_id: form.bon_commande_id ? parseInt(form.bon_commande_id) : null,
        lignes: lignes.map(l => ({
            bon_commande_ligne_id: l.bon_commande_ligne_id ? parseInt(l.bon_commande_ligne_id) : null,
            produit_id: parseInt(l.produit_id),
            depot_id: l.depot_id ? parseInt(l.depot_id) : null,
            description: l.description,
            quantite_attendue: parseFloat(l.quantite_attendue),
            quantite_recue: parseFloat(l.quantite_recue),
        }))
      };

      const { data: res } = await bonsReceptionApi.create(payload);
      toast.success('Réception enregistrée avec succès');
      navigate('/receptions');
    } catch (error) {
      console.error('create_bon_reception failed', error);
      toast.error(error?.message || error?.toString?.() || 'Erreur d\'enregistrement');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="btn-ghost p-2 rounded-lg text-emerald-600 hover:bg-emerald-50"><ArrowLeft size={20} /></button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <PackageCheck size={24} className="text-emerald-600" /> Saisir un Bon de Réception
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Confirmation d'arrivage physique des produits</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card p-6 border-emerald-100">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Informations Générales</h2>
          
          {bcPreloaded && (
             <div className="mb-4 p-3 bg-indigo-50 border border-indigo-100 rounded-lg text-sm text-indigo-800">
                 Fait suite à la commande <strong>{bcPreloaded.numero}</strong>. Le bon de commande sera mis à jour avec ces quantités réceptionnées.
             </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label">Fournisseur <span className="text-danger-500">*</span></label>
              <select name="fournisseur_id" value={form.fournisseur_id} onChange={handleFormChange} disabled={!!bcPreloaded} className={cn('input', errors.fournisseur_id && 'input-error')}>
                <option value="">Sélectionner un fournisseur...</option>
                {fournisseurs.map(f => <option key={f.id} value={f.id}>{f.nom}</option>)}
              </select>
              {errors.fournisseur_id && <p className="mt-1 text-xs text-danger-500">{errors.fournisseur_id}</p>}
            </div>
            <div>
              <label className="label">Date de réception</label>
              <input type="date" name="date" value={form.date} onChange={handleFormChange} className="input focus:ring-emerald-500 focus:border-emerald-500" />
            </div>
          </div>
        </div>

        <div className="card overflow-hidden border-emerald-100">
          <div className="p-4 border-b border-emerald-50 flex items-center justify-between bg-emerald-50/30">
            <h2 className="font-semibold text-emerald-900">Articles réceptionnés <span className="text-sm font-normal text-emerald-600 ml-2">(Impact direct sur stock Dépôt Central)</span></h2>
            <button type="button" onClick={addLigne} className="btn-secondary btn-sm bg-white border-emerald-200 text-emerald-700 hover:bg-emerald-50"><Plus size={14} /> Ajouter une ligne</button>
          </div>
          
          <div className="p-4 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  <th className="pb-3 w-1/3">Produit Catalogue*</th>
                  <th className="pb-3 w-1/3">Désignation</th>
                  <th className="pb-3 w-32">Qté Attendue</th>
                  <th className="pb-3 w-32">Reliquat</th>
                  <th className="pb-3 w-32">Qté Reçue*</th>
                  <th className="pb-3 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {lignes.map((ligne, index) => (
                  <tr key={ligne.id} className="group">
                    <td className="py-2 pr-2">
                        <select value={ligne.produit_id} onChange={e => handleLigneChange(ligne.id, 'produit_id', e.target.value)} className={cn('input text-sm py-1.5 px-2 focus:ring-emerald-500 focus:border-emerald-500', errors.lignes?.[index]?.produit_id && 'input-error')}>
                            <option value="">Sélectionner un produit stock...</option>
                            {produits.map(p => <option key={p.id} value={p.id}>{p.reference} - {p.nom}</option>)}
                        </select>
                         {errors.lignes?.[index]?.produit_id && <p className="mt-1 text-xs text-danger-500">{errors.lignes[index].produit_id}</p>}
                    </td>
                    <td className="py-2 pr-2">
                        <input type="text" readOnly value={ligne.description || ''} className="input text-sm py-1.5 px-2 bg-gray-50 cursor-not-allowed" />
                    </td>
                    <td className="py-2 pr-2">
                        <input type="number" step="0.01" min="0" value={ligne.quantite_attendue} onChange={e => handleLigneChange(ligne.id, 'quantite_attendue', e.target.value)} 
                            className="input text-sm py-1.5 px-2 focus:ring-emerald-500 focus:border-emerald-500 bg-gray-50" readOnly={!!bcPreloaded} />
                    </td>
                    <td className="py-2 pr-2 text-sm font-semibold text-warning-700">
                        {bcPreloaded ? ligne.quantite_attendue : '—'}
                    </td>
                    <td className="py-2 pr-2">
                        <input type="number" step="0.01" min="0" max={bcPreloaded ? ligne.quantite_attendue : undefined} value={ligne.quantite_recue} onChange={e => handleLigneChange(ligne.id, 'quantite_recue', e.target.value)} 
                            className={cn('input text-sm py-1.5 px-2 focus:ring-emerald-500 focus:border-emerald-500 font-bold text-success-700', errors.lignes?.[index]?.quantite_recue && 'input-error')} />
                    </td>
                    <td className="py-2 text-right">
                        <button type="button" onClick={() => removeLigne(ligne.id)} disabled={lignes.length <= 1}
                            className="p-1.5 text-gray-400 hover:text-danger-600 hover:bg-danger-50 rounded-lg transition-colors disabled:opacity-30">
                            <Trash2 size={16} />
                        </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          <div className="bg-gray-50 border-t border-gray-100 p-6">
              <label className="text-sm font-medium text-gray-700 block mb-1">Notes Internes sur le conditionnement / état (facultatif)</label>
              <textarea name="notes" value={form.notes} onChange={handleFormChange} className="input text-sm resize-none focus:ring-emerald-500 focus:border-emerald-500" rows={3} />
          </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 flex justify-end gap-3 z-10 md:pl-64">
          <div className="w-full max-w-5xl mx-auto flex justify-end gap-3">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary bg-emerald-600 hover:bg-emerald-700" disabled={saving || fournisseurs.length === 0}>
              {saving ? <><Loader2 size={16} className="animate-spin" /> Enregistrement...</> : <><Save size={16} /> Enregistrer la réception</>}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
