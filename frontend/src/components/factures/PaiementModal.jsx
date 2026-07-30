import { useState } from 'react';
import { X, Loader2, DollarSign } from 'lucide-react';
import facturesApi from '../../api/factures';
import toast from 'react-hot-toast';

export default function PaiementModal({ facture, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    montant: parseFloat(facture.solde_restant).toFixed(2), // Pre-fill with remaining amount
    mode: 'VIREMENT',
    reference: '',
    notes: ''
  });

  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const montantNum = parseFloat(formData.montant);
    
    if (isNaN(montantNum) || montantNum <= 0) {
      setError('A valid positive amount is required');
      return;
    }

    if (montantNum > parseFloat(facture.solde_restant)) {
      setError(`Cannot exceed the remaining balance (${facture.solde_restant} DH)`);
      return;
    }

    setLoading(true);
    try {
      await facturesApi.addPaiement(facture.id, {
          ...formData,
          montant: montantNum
      });
      toast.success('Paiement enregistré avec succès');
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Erreur lors de l’enregistrement');
      setError(err.response?.data?.message || 'Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-slide-up">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-gray-50">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <DollarSign size={18} className="text-success-600" /> Saisir un Paiement
          </h3>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-lg transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
            
            <div className="bg-blue-50 text-blue-800 p-3 rounded-lg text-sm mb-4 border border-blue-100 flex justify-between">
                <span>Solde à régler :</span>
                <span className="font-bold">{facture.solde_restant} DH</span>
            </div>

            {error && <div className="p-3 bg-danger-50 text-danger-700 rounded-lg text-sm">{error}</div>}

            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                    <label className="label">Date de règlement</label>
                    <input type="date" name="date" value={formData.date} onChange={handleChange} className="input" required />
                </div>
                <div className="space-y-1">
                    <label className="label">Montant (DH)</label>
                    <input type="number" step="0.01" min="0.01" max={facture.solde_restant} name="montant" value={formData.montant} onChange={handleChange} className="input font-mono text-right" required />
                </div>
            </div>

            <div className="space-y-1">
                <label className="label">Mode de règlement</label>
                <select name="mode" value={formData.mode} onChange={handleChange} className="input">
                    <option value="VIREMENT">Virement Bancaire</option>
                    <option value="CHEQUE">Chèque</option>
                    <option value="CB">Carte Bancaire</option>
                    <option value="ESPECES">Espèces</option>
                    <option value="AUTRE">Autre</option>
                </select>
            </div>

            <div className="space-y-1">
                <label className="label">Référence (optionnel)</label>
                <input type="text" name="reference" value={formData.reference} onChange={handleChange} placeholder="N° Chèque, Réf Virement..." className="input" />
            </div>
            
            <div className="space-y-1">
                <label className="label">Notes (optionnel)</label>
                <textarea name="notes" rows={2} value={formData.notes} onChange={handleChange} className="input resize-none" />
            </div>

            {/* Footer */}
            <div className="pt-4 flex justify-end gap-3 border-t border-gray-100 mt-6">
                <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
                <button type="submit" disabled={loading} className="btn-primary bg-success-600 hover:bg-success-700">
                    {loading ? <><Loader2 size={16} className="animate-spin" /> En cours...</> : 'Valider le paiement'}
                </button>
            </div>
        </form>
      </div>
    </div>
  );
}
