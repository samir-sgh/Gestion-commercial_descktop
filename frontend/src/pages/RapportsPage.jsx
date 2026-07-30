import { useState, useEffect } from 'react';
import { 
    Download, BarChart3, TrendingUp, Calendar, AlertCircle
} from 'lucide-react';
import rapportsApi from '../api/rapports';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import toast from 'react-hot-toast';

export default function RapportsPage() {
  const [loading, setLoading] = useState(true);
  const [ventes, setVentes] = useState([]);
  const [achats, setAchats] = useState([]);
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');

  const fetchRapports = async () => {
    setLoading(true);
    try {
      const params = {};
      if (dateDebut && dateFin) {
          params.date_debut = dateDebut;
          params.date_fin = dateFin;
      }
      
      const [ventesRes, achatsRes] = await Promise.all([
        rapportsApi.getVentes(params),
        rapportsApi.getAchats(params)
      ]);
      
      setVentes(ventesRes?.data || []);
      setAchats(achatsRes?.data || []);
    } catch (error) {
      console.error('Rapports fetch error', error);
      toast.error("Erreur lors du chargement des rapports");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRapports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilter = (e) => {
      e.preventDefault();
      fetchRapports();
  }

  const formatNumber = (val) => parseFloat(val || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const formatMois = (ym) => {
      if(!ym) return '';
      const [y, m] = ym.split('-');
      return new Date(y, m-1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2"><BarChart3 size={24} className="text-primary-600"/> Rapports & Analyses</h1>
          <p className="text-gray-500 text-sm mt-1">Consultez les résultats financiers mensuels détaillés.</p>
        </div>
        <div className="flex items-center gap-2">
           <button className="btn-secondary" title="Bientôt disponible"><Download size={16} /> Exporter CSV</button>
        </div>
      </div>

      <div className="card p-4">
         <form onSubmit={handleFilter} className="flex flex-col sm:flex-row gap-4 items-end">
            <div>
                <label className="label">Date de début</label>
                <div className="relative">
                    <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input type="date" value={dateDebut} onChange={e => setDateDebut(e.target.value)} className="input pl-10 h-10" />
                </div>
            </div>
            <div>
                <label className="label">Date de fin</label>
                <div className="relative">
                    <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input type="date" value={dateFin} onChange={e => setDateFin(e.target.value)} className="input pl-10 h-10" />
                </div>
            </div>
            <button type="submit" className="btn-primary h-10 px-6">Filtrer</button>
         </form>
      </div>

      {loading ? <LoadingSpinner /> : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card overflow-hidden">
                <div className="p-4 bg-primary-50 border-b border-primary-100 flex items-center gap-2">
                    <TrendingUp size={18} className="text-primary-700" />
                    <h2 className="font-semibold text-primary-900">Synthèse des Ventes (CA)</h2>
                </div>
                {ventes.length === 0 ? (
                    <div className="p-8 text-center text-gray-500 text-sm">Aucune donnée trouvée sur cette période.</div>
                ) : (
                    <div className="table-container">
                        <table className="table text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th>Mois</th>
                                    <th className="text-center">Transactions</th>
                                    <th className="text-right">Chiffre d'Affaires HT</th>
                                    <th className="text-right text-orange-600">Impayés</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ventes.map(v => (
                                    <tr key={v.mois} className="hover:bg-gray-50">
                                        <td className="font-medium text-gray-900 capitalize">{formatMois(v.mois)}</td>
                                        <td className="text-center text-gray-600">{v.nombre_factures}</td>
                                        <td className="text-right font-semibold text-primary-700">{formatNumber(v.total_ht)} DH</td>
                                        <td className="text-right font-medium text-orange-600">{formatNumber(v.total_restant)} DH</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className="card overflow-hidden">
                <div className="p-4 bg-warning-50 border-b border-warning-100 flex items-center gap-2">
                    <AlertCircle size={18} className="text-warning-700" />
                    <h2 className="font-semibold text-warning-900">Synthèse des Achats (Dépenses)</h2>
                </div>
                {achats.length === 0 ? (
                    <div className="p-8 text-center text-gray-500 text-sm">Aucune donnée trouvée sur cette période.</div>
                ) : (
                    <div className="table-container">
                        <table className="table text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th>Mois</th>
                                    <th className="text-center">Commandes</th>
                                    <th className="text-right">Total HT</th>
                                    <th className="text-right">Total TTC estimé</th>
                                </tr>
                            </thead>
                            <tbody>
                                {achats.map(a => (
                                    <tr key={a.mois} className="hover:bg-gray-50">
                                        <td className="font-medium text-gray-900 capitalize">{formatMois(a.mois)}</td>
                                        <td className="text-center text-gray-600">{a.nombre_commandes}</td>
                                        <td className="text-right font-medium text-gray-800">{formatNumber(a.total_ht)} DH</td>
                                        <td className="text-right font-semibold text-warning-700">{formatNumber(a.total_ttc)} DH</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
      )}
    </div>
  );
}
