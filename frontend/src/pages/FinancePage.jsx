import { useEffect, useState } from 'react';
import { Banknote, Calendar, Download, Landmark, ReceiptText, TrendingDown, TrendingUp, WalletCards } from 'lucide-react';
import toast from 'react-hot-toast';
import financeApi from '../api/finance';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { formatDate, formatMontant } from '../utils/formatters';

const emptyData = {
  kpis: {},
  journal_ventes: [],
  journal_achats: [],
};

function KpiCard({ title, value, icon: Icon, tone = 'primary', hint }) {
  const tones = {
    primary: 'bg-primary-50 text-primary-700 border-primary-100',
    success: 'bg-success-50 text-success-700 border-success-100',
    warning: 'bg-warning-50 text-warning-700 border-warning-100',
    danger: 'bg-danger-50 text-danger-700 border-danger-100',
    gray: 'bg-gray-50 text-gray-700 border-gray-100',
  };

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="mt-1 text-xl font-bold text-gray-900">{value}</p>
          {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
        </div>
        <div className={`rounded-xl border p-2 ${tones[tone]}`}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

function exportCsv(filename, rows) {
  if (!rows.length) {
    toast.error('Aucune ligne à exporter');
    return;
  }

  const headers = Object.keys(rows[0]);
  const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const csv = [headers.join(';'), ...rows.map((row) => headers.map((key) => escape(row[key])).join(';'))].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function FinancePage() {
  const [loading, setLoading] = useState(true);
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [data, setData] = useState(emptyData);

  const fetchFinance = async () => {
    setLoading(true);
    try {
      const params = {};
      if (dateDebut && dateFin) {
        params.date_debut = dateDebut;
        params.date_fin = dateFin;
      }

      const res = await financeApi.getDashboard(params);
      setData(res?.data || emptyData);
    } catch (error) {
      console.error('Finance fetch error', error);
      toast.error('Erreur lors du chargement finance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFinance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilter = (e) => {
    e.preventDefault();
    fetchFinance();
  };

  const kpis = data.kpis || {};
  const journalVentes = data.journal_ventes || [];
  const journalAchats = data.journal_achats || [];

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <Landmark size={24} className="text-primary-600" /> Finance / comptabilité
          </h1>
          <p className="mt-1 text-sm text-gray-500">Journaux, TVA, trésorerie et état des impayés.</p>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => exportCsv('export-comptable.csv', [...journalVentes, ...journalAchats])}
        >
          <Download size={16} /> Export comptable CSV
        </button>
      </div>

      <div className="card p-4">
        <form onSubmit={handleFilter} className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div>
            <label className="label">Date de début</label>
            <div className="relative">
              <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} className="input h-10 pl-10" />
            </div>
          </div>
          <div>
            <label className="label">Date de fin</label>
            <div className="relative">
              <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} className="input h-10 pl-10" />
            </div>
          </div>
          <button type="submit" className="btn-primary h-10 px-6">Filtrer</button>
        </form>
      </div>

      {loading ? <LoadingSpinner /> : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <KpiCard title="Journal ventes TTC" value={formatMontant(kpis.ventes_ttc)} icon={TrendingUp} tone="success" hint={`${kpis.nb_factures || 0} factures`} />
            <KpiCard title="Journal achats TTC" value={formatMontant(kpis.achats_ttc)} icon={TrendingDown} tone="warning" hint={`${kpis.nb_commandes || 0} commandes`} />
            <KpiCard title="TVA à payer" value={formatMontant(kpis.tva_a_payer)} icon={ReceiptText} tone={(kpis.tva_a_payer || 0) >= 0 ? 'danger' : 'success'} hint={`Collectée ${formatMontant(kpis.tva_collectee)} - Déductible ${formatMontant(kpis.tva_deductible)}`} />
            <KpiCard title="Trésorerie estimée" value={formatMontant(kpis.tresorerie_solde)} icon={WalletCards} tone="primary" hint={`Entrées ${formatMontant(kpis.tresorerie_entrees)}`} />
            <KpiCard title="Impayés clients" value={formatMontant(kpis.impayes)} icon={Banknote} tone="danger" hint="Solde restant des factures" />
            <KpiCard title="Ventes HT" value={formatMontant(kpis.ventes_ht)} icon={TrendingUp} tone="gray" />
            <KpiCard title="Achats HT" value={formatMontant(kpis.achats_ht)} icon={TrendingDown} tone="gray" />
            <KpiCard title="Encaissements" value={formatMontant(kpis.encaissements)} icon={WalletCards} tone="success" />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <JournalTable title="Journal des ventes" rows={journalVentes} type="vente" />
            <JournalTable title="Journal des achats" rows={journalAchats} type="achat" />
          </div>
        </>
      )}
    </div>
  );
}

function JournalTable({ title, rows, type }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 p-4">
        <h2 className="font-semibold text-gray-900">{title}</h2>
        <span className="text-xs text-gray-500">{rows.length} lignes</span>
      </div>
      {rows.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500">Aucune donnée sur cette période.</div>
      ) : (
        <div className="table-container">
          <table className="table text-sm">
            <thead className="bg-white">
              <tr>
                <th>Date</th>
                <th>Document</th>
                <th>Tiers</th>
                <th className="text-right">HT</th>
                <th className="text-right">TVA</th>
                <th className="text-right">TTC</th>
                {type === 'vente' && <th className="text-right">Impayé</th>}
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${type}-${row.id}`} className="hover:bg-gray-50">
                  <td className="text-gray-500 whitespace-nowrap">{formatDate(row.date)}</td>
                  <td className="font-medium text-gray-900">{row.numero}</td>
                  <td className="text-gray-600">{row.tiers || '-'}</td>
                  <td className="text-right">{formatMontant(row.total_ht)}</td>
                  <td className="text-right">{formatMontant(row.tva)}</td>
                  <td className="text-right font-semibold">{formatMontant(row.total_ttc)}</td>
                  {type === 'vente' && <td className="text-right text-orange-600">{formatMontant(row.solde_restant)}</td>}
                  <td><span className="badge badge-gray">{row.statut}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
