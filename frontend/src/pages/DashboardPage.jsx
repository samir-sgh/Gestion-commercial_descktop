import { useState, useEffect } from 'react';
import { TrendingUp, Users, AlertCircle, ShoppingCart, Receipt, Package, CalendarDays, Trophy, Boxes, Activity } from 'lucide-react';
import { Link } from 'react-router-dom';
import dashboardApi from '../api/dashboard';
import { stockApi } from '../api/produits';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import StatusBadge from '../components/shared/StatusBadge';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import useAuthStore from '../store/authStore';
import { formatMontant, formatDate } from '../utils/formatters';

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [stockAlerts, setStockAlerts] = useState([]);
  const [today, setToday] = useState(null);
  const [advanced, setAdvanced] = useState(null);
  const [advancedPeriod, setAdvancedPeriod] = useState('mois');
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const requests = [
          ['KPIs', dashboardApi.getKPIs(), {}],
          ["Aujourd'hui", dashboardApi.getToday(), {}],
          ['Dashboard avancé', dashboardApi.getAdvanced(advancedPeriod), {}],
          ['Graphique CA', dashboardApi.getChartCA(), []],
          ['Activité récente', dashboardApi.getRecentActivity(), []],
          ['Alertes stock', stockApi.getAlertes(), []],
        ];

        const [kpiRes, todayRes, advancedRes, chartRes, activityRes, stockAlertRes] = await Promise.allSettled(
          requests.map(([, promise]) => promise)
        );
        const results = [kpiRes, todayRes, advancedRes, chartRes, activityRes, stockAlertRes];
        const loadErrors = [];

        const unwrap = (index) => {
          const [label, , fallback] = requests[index];
          const result = results[index];
          if (result.status === 'fulfilled') {
            return result.value?.data ?? fallback;
          }

          loadErrors.push(`${label}: ${result.reason?.message || result.reason || 'Erreur inconnue'}`);
          return fallback;
        };

        const kpiData = unwrap(0);
        const todayData = unwrap(1);
        const advancedData = unwrap(2);
        const chartDataRes = unwrap(3);
        const activityData = unwrap(4);
        const stockAlertData = unwrap(5);

        setErrors(loadErrors);
         
        setKpis(kpiData || {});
        
        // Format chart data
        const formattedChart = (chartDataRes || []).map(item => {
            const [y, m] = item.mois.split('-');
            const date = new Date(y, m - 1);
            return {
                name: date.toLocaleDateString('fr-FR', { month: 'short' }),
                ca: parseFloat(item.total_ht || 0)
            };
        });
        setChartData(formattedChart);
        setRecentActivity(activityData || []);
        setStockAlerts(stockAlertData || []);
        setToday(todayData || {});
        setAdvanced(advancedData || {});

      } catch (error) {
        console.error("Dashboard fetch error", error);
        setKpis({});
        setChartData([]);
        setRecentActivity([]);
        setStockAlerts([]);
        setToday({});
        setAdvanced({});
        setErrors([error?.message || 'Erreur inconnue']);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [advancedPeriod]);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tableau de bord</h1>
          <p className="text-gray-500 text-sm mt-1">Bienvenue {user?.prenom}, voici l'aperçu de votre activité.</p>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="rounded-2xl border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700">
          <p className="font-semibold">Certaines données du dashboard n'ont pas pu être chargées.</p>
          <div className="mt-2 space-y-1">
            {errors.map((error, index) => (
              <p key={`${error}-${index}`}>{error}</p>
            ))}
          </div>
        </div>
      )}

      <div className="card overflow-hidden border-0 shadow-sm">
        <div className="border-b border-gray-100 bg-gray-50/70 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-primary-700">
              <CalendarDays size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Aujourd'hui</h2>
              <p className="text-sm text-gray-500">Ventes caisse/factures du jour et suivi des impayés.</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-4">
          <MetricCard
            title="Ventes du jour"
            value={formatMontant(today?.today_sales)}
            subtitle="Total TTC encaissé/facturé"
            icon={<TrendingUp size={20} className="text-white" />}
            colorClass="bg-primary-500"
          />
          <MetricCard
            title="Tickets"
            value={today?.ticket_count || 0}
            subtitle="Nombre de ventes"
            icon={<Receipt size={20} className="text-indigo-600" />}
            colorClass="bg-indigo-100"
            textColorClass="text-indigo-800"
          />
          <MetricCard
            title="Ticket moyen"
            value={formatMontant(today?.average_ticket)}
            subtitle="Moyenne TTC par ticket"
            icon={<ShoppingCart size={20} className="text-emerald-600" />}
            colorClass="bg-emerald-100"
            textColorClass="text-emerald-800"
          />
          <Link to="/factures?impayee=1">
            <MetricCard
              title="Factures impayées"
              value={formatMontant(today?.unpaid_invoices?.amount)}
              subtitle={`${today?.unpaid_invoices?.count || 0} facture(s)`}
              icon={<AlertCircle size={20} className="text-danger-600" />}
              colorClass="bg-danger-100"
              textColorClass="text-danger-700"
            />
          </Link>
        </div>

        <div className="border-t border-gray-100 p-5">
          <div className="mb-4 flex items-center gap-2">
            <Trophy size={18} className="text-warning-600" />
            <h3 className="font-semibold text-gray-900">Produits les plus vendus aujourd'hui</h3>
          </div>
          {(today?.best_selling_products || []).length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500">
              Aucune vente enregistrée aujourd'hui.
            </div>
          ) : (
            <div className="divide-y divide-gray-100 rounded-xl border border-gray-100">
              {today.best_selling_products.map((product, index) => (
                <div key={`${product.produit_nom}-${index}`} className="flex items-center justify-between gap-4 p-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-warning-50 text-sm font-bold text-warning-700">{index + 1}</span>
                    <div>
                      <p className="font-medium text-gray-900">{product.produit_nom}</p>
                      <p className="text-xs text-gray-500">Quantité vendue: {product.quantite}</p>
                    </div>
                  </div>
                  <span className="font-semibold text-gray-900">{formatMontant(product.total_ht)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <MetricCard 
          title="CA Mensuel (HT)" 
          value={formatMontant(kpis?.ca_mensuel)}
          subtitle="Facturé ce mois"
          icon={<TrendingUp size={20} className="text-white" />}
          colorClass="bg-primary-500"
        />
        <MetricCard 
          title="Factures Impayées" 
          value={formatMontant(kpis?.factures_impayees_montant)}
          subtitle={`${kpis?.factures_impayees_count || 0} facture(s) en attente`}
          icon={<AlertCircle size={20} className="text-danger-500" />}
          colorClass="bg-danger-100"
          textColorClass="text-danger-700"
        />
        <MetricCard 
          title="Dépenses Achats (Mensuel)" 
          value={formatMontant(kpis?.achats_mensuels)}
          subtitle="Commandes passées"
          icon={<ShoppingCart size={20} className="text-warning-600" />}
          colorClass="bg-warning-100"
          textColorClass="text-warning-800"
        />
        <MetricCard 
          title="Clients Actifs" 
          value={kpis?.clients_actifs || 0}
          subtitle="Dans votre base"
          icon={<Users size={20} className="text-emerald-600" />}
          colorClass="bg-emerald-100"
          textColorClass="text-emerald-800"
        />
        <Link to="/stock?alertes=1">
          <MetricCard
            title="Alertes Stock"
            value={stockAlerts.length}
            subtitle="Produits sous seuil"
            icon={<Package size={20} className="text-danger-600" />}
            colorClass="bg-danger-100"
            textColorClass={stockAlerts.length > 0 ? 'text-danger-700' : 'text-success-700'}
          />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart Area */}
        <div className="lg:col-span-2 card p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Évolution du Chiffre d'Affaires (HT)</h2>
            <p className="text-sm text-gray-500">Performances des 6 derniers mois</p>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} tickFormatter={(value) => `${value >= 1000 ? (value/1000) + 'k' : value}`} />
                <Tooltip 
                    cursor={{ fill: '#F3F4F6' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                    formatter={(value) => [formatMontant(value), 'CA ']}
                />
                <Bar dataKey="ca" fill="#3B82F6" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Activity Feed */}
        <div className="card border-0 shadow-sm flex flex-col">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Activité Récente</h2>
          </div>
          <div className="p-0 overflow-y-auto custom-scrollbar flex-1 max-h-[340px]">
            {recentActivity.length === 0 ? (
                <div className="p-8 text-center text-gray-500 text-sm">
                    Aucune activité récente.
                </div>
            ) : (
                <div className="divide-y divide-gray-50">
                {recentActivity.map((activity, idx) => (
                    <div key={idx} className="p-4 hover:bg-gray-50 transition-colors flex items-start gap-4">
                        <div className={`mt-1 w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${activity.type === 'FACTURE' ? 'bg-primary-50 text-primary-600' : 'bg-warning-50 text-warning-600'}`}>
                            {activity.type === 'FACTURE' ? <Receipt size={14} /> : <ShoppingCart size={14} />}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900">{activity.titre}</p>
                            <p className="text-xs text-gray-500 truncate">{activity.refStr}</p>
                            <p className="text-xs text-gray-400 mt-0.5">{formatDate(activity.date)}</p>
                        </div>
                        <div className="text-right shrink-0">
                            <p className="text-sm font-semibold text-gray-900">{formatMontant(activity.montant)}</p>
                            <div className="mt-1 scale-90 origin-right"><StatusBadge status={activity.statut} /></div>
                        </div>
                    </div>
                ))}
                </div>
            )}
          </div>
          <div className="p-3 border-t border-gray-100 bg-gray-50 text-center rounded-b-xl">
             <span className="text-xs text-gray-500">Mise à jour en temps réel</span>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden border-0 shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 bg-gray-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Dashboard avancé</h2>
            <p className="text-sm text-gray-500">KPIs période, marge, ventes/achats, stock dormant, impayés et activité utilisateurs.</p>
          </div>
          <select value={advancedPeriod} onChange={(event) => setAdvancedPeriod(event.target.value)} className="input h-10 w-full sm:w-44">
            <option value="jour">Jour</option>
            <option value="semaine">Semaine</option>
            <option value="mois">Mois</option>
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-5">
          <MetricCard title="Ventes HT" value={formatMontant(advanced?.kpis?.ventes_ht)} subtitle={`${advanced?.kpis?.nb_factures || 0} facture(s)`} icon={<TrendingUp size={20} className="text-white" />} colorClass="bg-primary-500" />
          <MetricCard title="Achats HT" value={formatMontant(advanced?.kpis?.achats_ht)} subtitle={`${advanced?.kpis?.nb_achats || 0} commande(s)`} icon={<ShoppingCart size={20} className="text-warning-600" />} colorClass="bg-warning-100" textColorClass="text-warning-800" />
          <MetricCard title="Marge estimée" value={formatMontant(advanced?.kpis?.marge)} subtitle={`${Number(advanced?.kpis?.taux_marge || 0).toFixed(1)} %`} icon={<Trophy size={20} className="text-emerald-600" />} colorClass="bg-emerald-100" textColorClass="text-emerald-800" />
          <MetricCard title="Impayés" value={formatMontant(advanced?.kpis?.impayes)} subtitle="Solde restant" icon={<AlertCircle size={20} className="text-danger-600" />} colorClass="bg-danger-100" textColorClass="text-danger-700" />
          <MetricCard title="Stock dormant" value={(advanced?.dormant_stock || []).length} subtitle="Sans mouvement 90j" icon={<Boxes size={20} className="text-gray-700" />} colorClass="bg-gray-100" />
        </div>

        <div className="grid grid-cols-1 gap-6 p-5 xl:grid-cols-3">
          <div className="xl:col-span-2 rounded-2xl border border-gray-100 p-4">
            <h3 className="mb-4 font-semibold text-gray-900">Graphique ventes / achats</h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={advanced?.chart || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                  <XAxis dataKey="periode" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#6B7280' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} tickFormatter={(value) => `${value >= 1000 ? `${value / 1000}k` : value}`} />
                  <Tooltip formatter={(value) => formatMontant(value)} />
                  <Legend />
                  <Bar dataKey="ventes_ht" name="Ventes HT" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="achats_ht" name="Achats HT" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <AdvancedList title="Top produits" rows={(advanced?.top_products || []).map((p) => ({ title: `${p.reference ? `${p.reference} - ` : ''}${p.produit_nom}`, subtitle: `Qté ${p.quantite} · Marge ${formatMontant(p.marge)}`, value: formatMontant(p.total_ht) }))} />
        </div>

        <div className="grid grid-cols-1 gap-6 p-5 pt-0 xl:grid-cols-3">
          <AdvancedList title="Stock dormant" rows={(advanced?.dormant_stock || []).map((p) => ({ title: `${p.reference} - ${p.nom}`, subtitle: `Qté ${p.quantite} · Dernier mouv. ${formatDate(p.dernier_mouvement)}`, value: formatMontant(p.valeur_stock) }))} />
          <AdvancedList title="Impayés" rows={(advanced?.unpaid || []).map((f) => ({ title: `${f.numero} - ${f.client_nom}`, subtitle: `Échéance ${formatDate(f.date_echeance)}`, value: formatMontant(f.solde_restant) }))} />
          <AdvancedList title="Activité utilisateurs" rows={(advanced?.user_activity || []).map((a) => ({ title: `${a.user_nom} · ${a.module}`, subtitle: `${a.action || 'Action'} · ${formatDate(a.created_at, true)}`, value: '' }))} icon={<Activity size={16} className="text-primary-600" />} />
        </div>
      </div>
    </div>
  );
}

function AdvancedList({ title, rows, icon }) {
  return (
    <div className="rounded-2xl border border-gray-100 p-4">
      <div className="mb-4 flex items-center gap-2">
        {icon}
        <h3 className="font-semibold text-gray-900">{title}</h3>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 p-5 text-center text-sm text-gray-500">Aucune donnée</div>
      ) : (
        <div className="divide-y divide-gray-100">
          {rows.map((row, index) => (
            <div key={`${row.title}-${index}`} className="flex items-start justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-gray-900">{row.title}</p>
                <p className="text-xs text-gray-500">{row.subtitle}</p>
              </div>
              {row.value && <span className="shrink-0 text-sm font-semibold text-gray-900">{row.value}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MetricCard({ title, value, subtitle, icon, colorClass, textColorClass = "text-gray-900" }) {
  return (
    <div className="card p-5 border-0 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
      <div className="flex items-start justify-between">
        <div className="z-10 relative">
          <p className="text-sm font-medium text-gray-500 mb-1">{title}</p>
          <h3 className={`text-2xl font-bold ${textColorClass}`}>{value}</h3>
          {subtitle && <p className="text-xs text-gray-400 mt-2">{subtitle}</p>}
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 z-10 relative shadow-sm ${colorClass}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
