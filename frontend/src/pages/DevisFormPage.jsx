import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, ArrowLeft, Loader2, Plus, Trash2 } from 'lucide-react';
import devisApi from '../api/devis';
import clientsApi from '../api/clients';
import { produitsApi } from '../api/produits';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';
import { formatMontant } from '../utils/formatters';
import { formatClientName } from '../utils/clientName';

export default function DevisFormPage() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Data for selects
  const [clients, setClients] = useState([]);
  const [produits, setProduits] = useState([]);

  // Form State
  const [form, setForm] = useState({
    client_id: '',
    date_emission: new Date().toISOString().split('T')[0],
    date_validite: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    remise_globale: 0,
    notes_client: '',
  });

  const [lignes, setLignes] = useState([
    { id: 1, produit_id: '', description: '', quantite: 1, prix_unitaire_ht: 0, remise: 0 }
  ]);

  const [errors, setErrors] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [clientsRes, produitsRes] = await Promise.all([
          clientsApi.getAll({ limit: 100 }), // Simple unpaginated fetch for MVP
          produitsApi.getAll({ limit: 100 })
        ]);
        setClients(clientsRes.data.data);
        setProduits(produitsRes.data.data);
      } catch (err) {
        toast.error('Erreur lors du chargement des données (clients/produits)');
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
            // Auto-fill description and price if a product is selected
            if (field === 'produit_id' && value) {
                const p = produits.find(p => p.id.toString() === value.toString());
                if (p) {
                    updated.description = p.nom;
                    updated.prix_unitaire_ht = p.prix_vente ?? 0;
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
        { id: Date.now(), produit_id: '', description: '', quantite: 1, prix_unitaire_ht: 0, remise: 0 }
    ]);
  };

  const removeLigne = (id) => {
    if (lignes.length <= 1) return;
    setLignes(prev => prev.filter(l => l.id !== id));
  };

  // Calculations for live preview
  const subTotalHt = lignes.reduce((acc, l) => acc + (parseFloat(l.quantite || 0) * parseFloat(l.prix_unitaire_ht || 0) * (1 - parseFloat(l.remise || 0)/100)), 0);
  const totalRemiseGlobale = subTotalHt * (parseFloat(form.remise_globale || 0) / 100);
  const totalHtApresGlobal = subTotalHt - totalRemiseGlobale;
  // Approximation for preview: 20% TVA default on everything
  const totalTva = totalHtApresGlobal * 0.20; 
  const totalTtc = totalHtApresGlobal + totalTva;

  const validate = () => {
    const err = {};
    if (!form.client_id) err.client_id = 'Le client est requis';
    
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
        client_id: parseInt(form.client_id, 10),
        remise_globale: parseFloat(form.remise_globale || 0),
        lignes: lignes.map(l => ({
            produit_id: l.produit_id ? parseInt(l.produit_id) : null,
            description: l.description,
            quantite: parseFloat(l.quantite),
            prix_unitaire_ht: parseFloat(l.prix_unitaire_ht),
            remise: parseFloat(l.remise || 0)
        }))
      };

      const res = await devisApi.create(payload);
      toast.success('Devis créé avec succès');
      navigate(`/devis/${res.data.id}`);
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur de création');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/devis')} className="btn-ghost p-2 rounded-lg"><ArrowLeft size={20} /></button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Créer un Devis</h1>
          <p className="text-gray-500 text-sm mt-0.5">Remplissez les informations du devis et ajoutez les articles</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Informations Générales */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Informations du document</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-1">
              <label className="label">Client <span className="text-danger-500">*</span></label>
              <select name="client_id" value={form.client_id} onChange={handleFormChange} className={cn('input', errors.client_id && 'input-error')}>
                <option value="">Sélectionner un client...</option>
                {clients.map(c => <option key={c.id} value={c.id}>{formatClientName(c)}</option>)}
              </select>
              {errors.client_id && <p className="mt-1 text-xs text-danger-500">{errors.client_id}</p>}
            </div>
            <div>
              <label className="label">Date d'émission</label>
              <input type="date" name="date_emission" value={form.date_emission} onChange={handleFormChange} className="input" />
            </div>
            <div>
              <label className="label">Date de validité</label>
              <input type="date" name="date_validite" value={form.date_validite} onChange={handleFormChange} className="input" />
            </div>
          </div>
        </div>

        {/* Lignes du Devis */}
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
            <h2 className="font-semibold text-gray-900">Articles / Prestations</h2>
            <button type="button" onClick={addLigne} className="btn-secondary btn-sm bg-white"><Plus size={14} /> Ajouter une ligne</button>
          </div>
          
          <div className="p-4 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  <th className="pb-3 w-1/4">Produit (Optionnel)</th>
                  <th className="pb-3 w-1/3">Description*</th>
                  <th className="pb-3 w-24">Qté*</th>
                  <th className="pb-3 w-32">Prix U. HT*</th>
                  <th className="pb-3 w-24">Remise %</th>
                  <th className="pb-3 w-32 text-right">Total HT</th>
                  <th className="pb-3 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {lignes.map((ligne, index) => (
                  <tr key={ligne.id} className="group">
                    <td className="py-2 pr-2">
                        <select value={ligne.produit_id} onChange={e => handleLigneChange(ligne.id, 'produit_id', e.target.value)} className="input text-sm py-1.5 px-2">
                            <option value="">-- Article libre --</option>
                            {produits.map(p => <option key={p.id} value={p.id}>{p.reference} - {p.nom}</option>)}
                        </select>
                    </td>
                    <td className="py-2 pr-2">
                        <textarea rows={1} value={ligne.description} onChange={e => handleLigneChange(ligne.id, 'description', e.target.value)} 
                            className={cn('input text-sm py-1.5 px-2 min-h-[38px] resize-y', errors.lignes?.[index]?.description && 'input-error')} placeholder="Description de l'article" />
                    </td>
                    <td className="py-2 pr-2">
                        <input type="number" step="0.01" min="0" value={ligne.quantite} onChange={e => handleLigneChange(ligne.id, 'quantite', e.target.value)} 
                            className={cn('input text-sm py-1.5 px-2', errors.lignes?.[index]?.quantite && 'input-error')} />
                    </td>
                    <td className="py-2 pr-2">
                        <input type="number" step="0.01" min="0" value={ligne.prix_unitaire_ht} onChange={e => handleLigneChange(ligne.id, 'prix_unitaire_ht', e.target.value)} className="input text-sm py-1.5 px-2" />
                    </td>
                    <td className="py-2 pr-2">
                        <input type="number" step="1" min="0" max="100" value={ligne.remise} onChange={e => handleLigneChange(ligne.id, 'remise', e.target.value)} className="input text-sm py-1.5 px-2" />
                    </td>
                    <td className="py-2 pr-2 text-right font-mono text-sm font-medium text-gray-700">
                        {((parseFloat(ligne.quantite || 0) * parseFloat(ligne.prix_unitaire_ht || 0)) * (1 - parseFloat(ligne.remise || 0)/100)).toFixed(2)}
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
                  <label className="text-sm font-medium text-gray-700 block mb-1">Notes Client (visibles sur le devis)</label>
                  <textarea name="notes_client" value={form.notes_client} onChange={handleFormChange} className="input text-sm resize-none" rows={3} placeholder="Conditions particulières, remerciements..." />
                </div>
            </div>
            
            <div className="w-full md:w-80 space-y-3">
                <div className="flex justify-between text-sm text-gray-600">
                    <span>Sous-total HT</span>
                    <span className="font-mono">{subTotalHt.toFixed(2)} DH</span>
                </div>
                <div className="flex justify-between items-center text-sm text-gray-600">
                    <span>Remise globale (%)</span>
                    <input type="number" name="remise_globale" value={form.remise_globale} onChange={handleFormChange} min="0" max="100" className="input w-24 text-right py-1" />
                </div>
                <div className="flex justify-between text-sm text-gray-600 font-medium pt-2 border-t border-gray-200">
                    <span>Total HT Final</span>
                    <span className="font-mono">{totalHtApresGlobal.toFixed(2)} DH</span>
                </div>
                <div className="flex justify-between text-sm text-gray-500">
                    <span>TVA (Estimée 20%)</span>
                    <span className="font-mono">{totalTva.toFixed(2)} DH</span>
                </div>
                <div className="flex justify-between text-lg font-bold text-accent-700 pt-2 border-t border-gray-200">
                    <span>Total TTC</span>
                    <span className="font-mono">{totalTtc.toFixed(2)} DH</span>
                </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 flex justify-end gap-3 z-10 md:pl-64">
           {/* pl-64 to accommodate the sidebar if layout uses standard width mapping. We can just use flex justify-end container */}
          <div className="w-full max-w-5xl mx-auto flex justify-end gap-3">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary" disabled={saving || clients.length === 0}>
              {saving ? <><Loader2 size={16} className="animate-spin" /> Enregistrement...</> : <><Save size={16} /> Créer le Devis</>}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
