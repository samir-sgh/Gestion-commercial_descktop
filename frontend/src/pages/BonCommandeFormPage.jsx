import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, ArrowLeft, Loader2, Plus, Trash2 } from 'lucide-react';
import bonsCommandeApi from '../api/bonsCommande';
import fournisseursApi from '../api/fournisseurs';
import { produitsApi } from '../api/produits';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';
import { formatMontant } from '../utils/formatters';

export default function BonCommandeFormPage() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [fournisseurs, setFournisseurs] = useState([]);
  const [produits, setProduits] = useState([]);

  const [form, setForm] = useState({
    fournisseur_id: '',
    date_emission: new Date().toISOString().split('T')[0],
    date_livraison_prevue: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    notes: '',
  });

  const [lignes, setLignes] = useState([
    { id: 1, produit_id: '', description: '', quantite: 1, prix_unitaire_ht: 0 }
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
      } catch (err) {
        toast.error('Erreur lors du chargement des données');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const handleLigneChange = (id, field, value) => {
    setLignes(prev => prev.map(l => {
        if (l.id === id) {
            const updated = { ...l, [field]: value };
            // Auto-fill description and BUY price if product selected
            if (field === 'produit_id' && value) {
                const p = produits.find(p => p.id.toString() === value.toString());
                if (p) {
                    updated.description = p.nom;
                    updated.prix_unitaire_ht = p.prix_achat ?? p.prix_vente ?? 0;
                }
            }
            return updated;
        }
        return l;
    }));
  };

  const addLigne = () => {
    setLignes(prev => [
        ...prev, 
        { id: Date.now(), produit_id: '', description: '', quantite: 1, prix_unitaire_ht: 0 }
    ]);
  };

  const removeLigne = (id) => {
    if (lignes.length <= 1) return;
    setLignes(prev => prev.filter(l => l.id !== id));
  };

  const totalHt = lignes.reduce((acc, l) => acc + (parseFloat(l.quantite || 0) * parseFloat(l.prix_unitaire_ht || 0)), 0);
  const totalTva = totalHt * 0.20; 
  const totalTtc = totalHt + totalTva;

  const validate = () => {
    const err = {};
    if (!form.fournisseur_id) err.fournisseur_id = 'Le fournisseur est requis';
    
    // Check lines
    const lignesErr = [];
    let hasLigneErr = false;
    lignes.forEach((l, i) => {
        const errL = {};
        if (!l.description.trim()) { errL.description = 'Requis'; hasLigneErr = true; }
        if (!l.quantite || l.quantite <= 0) { errL.quantite = '>0 req.'; hasLigneErr = true; }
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
        lignes: lignes.map(l => ({
            produit_id: l.produit_id ? parseInt(l.produit_id) : null,
            description: l.description,
            quantite: parseFloat(l.quantite),
            prix_unitaire_ht: parseFloat(l.prix_unitaire_ht),
        }))
      };

      const { data: res } = await bonsCommandeApi.create(payload);
      toast.success('Commande créée avec succès');
      navigate('/bons-commande');
    } catch (error) {
      console.error('create_bon_commande failed', error);
      toast.error(error?.message || error?.toString?.() || 'Erreur de création');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/bons-commande')} className="btn-ghost p-2 rounded-lg text-indigo-600 hover:bg-indigo-50"><ArrowLeft size={20} /></button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Émettre un Bon de Commande</h1>
          <p className="text-gray-500 text-sm mt-0.5">Demande d'achat vers un fournisseur</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card p-6 border-indigo-100">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Informations de la commande</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-1">
              <label className="label">Fournisseur <span className="text-danger-500">*</span></label>
              <select name="fournisseur_id" value={form.fournisseur_id} onChange={handleFormChange} className={cn('input', errors.fournisseur_id && 'input-error')}>
                <option value="">Sélectionner un fournisseur...</option>
                {fournisseurs.map(f => <option key={f.id} value={f.id}>{f.nom}</option>)}
              </select>
              {errors.fournisseur_id && <p className="mt-1 text-xs text-danger-500">{errors.fournisseur_id}</p>}
            </div>
            <div>
              <label className="label">Date d'émission</label>
              <input type="date" name="date_emission" value={form.date_emission} onChange={handleFormChange} className="input" />
            </div>
            <div>
              <label className="label">Date de livraison souhaitée</label>
              <input type="date" name="date_livraison_prevue" value={form.date_livraison_prevue} onChange={handleFormChange} className="input" />
            </div>
          </div>
        </div>

        <div className="card overflow-hidden border-indigo-100">
          <div className="p-4 border-b border-indigo-50 flex items-center justify-between bg-indigo-50/30">
            <h2 className="font-semibold text-indigo-900">Articles à commander</h2>
            <button type="button" onClick={addLigne} className="btn-secondary btn-sm bg-white border-indigo-200 text-indigo-700 hover:bg-indigo-50"><Plus size={14} /> Ajouter une ligne</button>
          </div>
          
          <div className="p-4 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  <th className="pb-3 w-1/4">Produit Catalogue</th>
                  <th className="pb-3 w-1/3">Désignation*</th>
                  <th className="pb-3 w-32">Qté*</th>
                  <th className="pb-3 w-32">Coût Unitaire HT*</th>
                  <th className="pb-3 w-32 text-right">Total HT</th>
                  <th className="pb-3 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {lignes.map((ligne, index) => (
                  <tr key={ligne.id} className="group">
                    <td className="py-2 pr-2">
                        <select value={ligne.produit_id} onChange={e => handleLigneChange(ligne.id, 'produit_id', e.target.value)} className="input text-sm py-1.5 px-2 focus:ring-indigo-500 focus:border-indigo-500">
                            <option value="">-- Article libre --</option>
                            {produits.map(p => <option key={p.id} value={p.id}>{p.reference} - {p.nom}</option>)}
                        </select>
                    </td>
                    <td className="py-2 pr-2">
                        <textarea rows={1} value={ligne.description} onChange={e => handleLigneChange(ligne.id, 'description', e.target.value)} 
                            className={cn('input text-sm py-1.5 px-2 min-h-[38px] resize-y focus:ring-indigo-500 focus:border-indigo-500', errors.lignes?.[index]?.description && 'input-error')} placeholder="Désignation" />
                    </td>
                    <td className="py-2 pr-2">
                        <input type="number" step="0.01" min="0" value={ligne.quantite} onChange={e => handleLigneChange(ligne.id, 'quantite', e.target.value)} 
                            className={cn('input text-sm py-1.5 px-2 focus:ring-indigo-500 focus:border-indigo-500', errors.lignes?.[index]?.quantite && 'input-error')} />
                    </td>
                    <td className="py-2 pr-2">
                        <input type="number" step="0.01" min="0" value={ligne.prix_unitaire_ht} onChange={e => handleLigneChange(ligne.id, 'prix_unitaire_ht', e.target.value)} className="input text-sm py-1.5 px-2 focus:ring-indigo-500 focus:border-indigo-500" />
                    </td>
                    <td className="py-2 pr-2 text-right font-mono text-sm font-medium text-gray-700">
                        {(parseFloat(ligne.quantite || 0) * parseFloat(ligne.prix_unitaire_ht || 0)).toFixed(2)}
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
          
          <div className="bg-gray-50 border-t border-gray-100 p-6 flex flex-col md:flex-row justify-between gap-6">
            <div className="flex-1 space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">Notes Internes ou Destinées au fournisseur</label>
                  <textarea name="notes" value={form.notes} onChange={handleFormChange} className="input text-sm resize-none focus:ring-indigo-500 focus:border-indigo-500" rows={3} placeholder="Instruction de livraison..." />
                </div>
            </div>
            
            <div className="w-full md:w-80 space-y-3">
                <div className="flex justify-between text-sm text-gray-600 font-medium pt-2">
                    <span>Total HT</span>
                    <span className="font-mono">{totalHt.toFixed(2)} DH</span>
                </div>
                <div className="flex justify-between text-sm text-gray-500">
                    <span>TVA (Estimée 20%)</span>
                    <span className="font-mono">{totalTva.toFixed(2)} DH</span>
                </div>
                <div className="flex justify-between text-lg font-bold text-indigo-700 pt-2 border-t border-indigo-100">
                    <span>Total TTC Estimé</span>
                    <span className="font-mono">{totalTtc.toFixed(2)} DH</span>
                </div>
            </div>
          </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 flex justify-end gap-3 z-10 md:pl-64">
          <div className="w-full max-w-5xl mx-auto flex justify-end gap-3">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary bg-indigo-600 hover:bg-indigo-700" disabled={saving || fournisseurs.length === 0}>
              {saving ? <><Loader2 size={16} className="animate-spin" /> Enregistrement...</> : <><Save size={16} /> Valider la Commande</>}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
