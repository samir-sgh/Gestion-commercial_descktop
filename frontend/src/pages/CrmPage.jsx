import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCcw, Target, UsersRound } from 'lucide-react';
import toast from 'react-hot-toast';
import crmApi from '../api/crm';
import clientsApi from '../api/clients';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { formatDate, formatMontant } from '../utils/formatters';

const emptyRelance = { client_id: '', type: 'APPEL', sujet: '', date_prevue: '', responsable: '', notes: '' };
const emptyEcheance = { client_id: '', titre: '', type: 'COMMERCIALE', date_echeance: '', notes: '' };
const emptyOpportunite = { client_id: '', titre: '', etape: 'NOUVELLE', montant_estime: 0, probabilite: 20, date_cloture_prevue: '', source: '', notes: '' };

export default function CrmPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clients, setClients] = useState([]);
  const [relances, setRelances] = useState([]);
  const [echeances, setEcheances] = useState([]);
  const [opportunites, setOpportunites] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [relanceForm, setRelanceForm] = useState(emptyRelance);
  const [echeanceForm, setEcheanceForm] = useState(emptyEcheance);
  const [opportuniteForm, setOpportuniteForm] = useState(emptyOpportunite);

  const loadData = async () => {
    setLoading(true);
    try {
      const [clientsRes, relancesRes, echeancesRes, opportunitesRes] = await Promise.all([
        clientsApi.getAll({ page: 1, page_size: 500 }),
        crmApi.getRelances(),
        crmApi.getEcheances(),
        crmApi.getOpportunites(),
      ]);
      setClients(clientsRes?.data?.data || []);
      setRelances(relancesRes?.data || []);
      setEcheances(echeancesRes?.data || []);
      setOpportunites(opportunitesRes?.data || []);
    } catch (error) {
      toast.error(error?.message || 'Erreur chargement CRM');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const selectedClient = useMemo(() => clients.find((c) => Number(c.id) === Number(selectedClientId)), [clients, selectedClientId]);
  const openRelances = relances.filter((item) => item.statut !== 'TERMINEE');
  const openOpps = opportunites.filter((item) => item.statut === 'OUVERTE');
  const pipeline = openOpps.reduce((sum, item) => sum + Number(item.montant_estime || 0) * Number(item.probabilite || 0) / 100, 0);

  const loadHistory = async (clientId) => {
    setSelectedClientId(clientId);
    setRelanceForm((prev) => ({ ...prev, client_id: clientId }));
    setEcheanceForm((prev) => ({ ...prev, client_id: clientId }));
    setOpportuniteForm((prev) => ({ ...prev, client_id: clientId }));
    if (!clientId) return setHistory([]);
    try {
      const response = await crmApi.getClientHistory(clientId);
      setHistory(response?.data || []);
    } catch (error) {
      toast.error(error?.message || 'Erreur historique client');
    }
  };

  const save = async (event, apiCall, form, reset, success) => {
    event.preventDefault();
    setSaving(true);
    try {
      await apiCall(form);
      toast.success(success);
      reset();
      await loadData();
      if (selectedClientId) await loadHistory(selectedClientId);
    } catch (error) {
      toast.error(error?.message || 'Erreur CRM');
    } finally {
      setSaving(false);
    }
  };

  const closeRelance = async (id) => {
    setSaving(true);
    try {
      await crmApi.closeRelance({ id });
      toast.success('Relance terminée');
      await loadData();
      if (selectedClientId) await loadHistory(selectedClientId);
    } catch (error) {
      toast.error(error?.message || 'Erreur clôture relance');
    } finally {
      setSaving(false);
    }
  };

  const updateOpp = async (id, statut) => {
    setSaving(true);
    try {
      await crmApi.updateOpportuniteStatut({ id, statut });
      toast.success('Opportunité mise à jour');
      await loadData();
      if (selectedClientId) await loadHistory(selectedClientId);
    } catch (error) {
      toast.error(error?.message || 'Erreur opportunité');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><UsersRound size={24} className="text-primary-600" /> CRM / relation client</h1>
          <p className="mt-1 text-sm text-gray-500">Historique complet, relances, notes, échéances et opportunités.</p>
        </div>
        <button onClick={loadData} className="btn-secondary"><RefreshCcw size={16} /> Actualiser</button>
      </div>

      {loading ? <LoadingSpinner /> : <>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <Kpi title="Relances ouvertes" value={openRelances.length} />
          <Kpi title="Échéances" value={echeances.filter((e) => e.statut !== 'TERMINEE').length} />
          <Kpi title="Opportunités ouvertes" value={openOpps.length} />
          <Kpi title="Pipeline pondéré" value={formatMontant(pipeline)} />
        </div>

        <div className="card p-4">
          <label className="label">Client</label>
          <select className="input" value={selectedClientId} onChange={(e) => loadHistory(e.target.value)}>
            <option value="">Sélectionner un client pour voir l’historique complet</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.nom} {client.prenom || ''}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <CrmForm title="Relance" onSubmit={(e) => save(e, crmApi.createRelance, relanceForm, () => setRelanceForm({ ...emptyRelance, client_id: selectedClientId }), 'Relance créée')} saving={saving}>
            <ClientSelect clients={clients} value={relanceForm.client_id} onChange={(value) => setRelanceForm((p) => ({ ...p, client_id: value }))} />
            <Input label="Sujet" value={relanceForm.sujet} onChange={(value) => setRelanceForm((p) => ({ ...p, sujet: value }))} />
            <div className="grid grid-cols-2 gap-3"><Select label="Type" value={relanceForm.type} onChange={(value) => setRelanceForm((p) => ({ ...p, type: value }))} options={['APPEL', 'EMAIL', 'VISITE']} /><Input label="Date prévue" type="date" value={relanceForm.date_prevue} onChange={(value) => setRelanceForm((p) => ({ ...p, date_prevue: value }))} /></div>
            <Input label="Responsable" value={relanceForm.responsable} onChange={(value) => setRelanceForm((p) => ({ ...p, responsable: value }))} />
          </CrmForm>

          <CrmForm title="Échéance" onSubmit={(e) => save(e, crmApi.createEcheance, echeanceForm, () => setEcheanceForm({ ...emptyEcheance, client_id: selectedClientId }), 'Échéance créée')} saving={saving}>
            <ClientSelect clients={clients} value={echeanceForm.client_id} onChange={(value) => setEcheanceForm((p) => ({ ...p, client_id: value }))} />
            <Input label="Titre" value={echeanceForm.titre} onChange={(value) => setEcheanceForm((p) => ({ ...p, titre: value }))} />
            <div className="grid grid-cols-2 gap-3"><Select label="Type" value={echeanceForm.type} onChange={(value) => setEcheanceForm((p) => ({ ...p, type: value }))} options={['COMMERCIALE', 'PAIEMENT', 'CONTRAT']} /><Input label="Date" type="date" value={echeanceForm.date_echeance} onChange={(value) => setEcheanceForm((p) => ({ ...p, date_echeance: value }))} /></div>
          </CrmForm>

          <CrmForm title="Opportunité" onSubmit={(e) => save(e, crmApi.createOpportunite, opportuniteForm, () => setOpportuniteForm({ ...emptyOpportunite, client_id: selectedClientId }), 'Opportunité créée')} saving={saving}>
            <ClientSelect clients={clients} value={opportuniteForm.client_id} onChange={(value) => setOpportuniteForm((p) => ({ ...p, client_id: value }))} />
            <Input label="Titre" value={opportuniteForm.titre} onChange={(value) => setOpportuniteForm((p) => ({ ...p, titre: value }))} />
            <div className="grid grid-cols-2 gap-3"><Input label="Montant" type="number" value={opportuniteForm.montant_estime} onChange={(value) => setOpportuniteForm((p) => ({ ...p, montant_estime: value }))} /><Input label="Probabilité %" type="number" value={opportuniteForm.probabilite} onChange={(value) => setOpportuniteForm((p) => ({ ...p, probabilite: value }))} /></div>
          </CrmForm>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <RelancesTable rows={relances} onClose={closeRelance} saving={saving} />
          <OpportunitesTable rows={opportunites} onUpdate={updateOpp} saving={saving} />
        </div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <SimpleTable title="Échéances" headers={['Client', 'Titre', 'Date', 'Statut']} rows={echeances.map((e) => [e.client_nom, e.titre, formatDate(e.date_echeance), e.statut])} />
          <HistoryTable client={selectedClient} rows={history} />
        </div>
      </>}
    </div>
  );
}

function Kpi({ title, value }) { return <div className="card p-4"><p className="text-sm text-gray-500">{title}</p><p className="mt-1 text-2xl font-bold text-gray-900">{value}</p></div>; }
function Input({ label, value, onChange, type = 'text' }) { return <div><label className="label">{label}</label><input className="input" type={type} value={value} onChange={(e) => onChange(e.target.value)} /></div>; }
function Select({ label, value, onChange, options }) { return <div><label className="label">{label}</label><select className="input" value={value} onChange={(e) => onChange(e.target.value)}>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></div>; }
function ClientSelect({ clients, value, onChange }) { return <div><label className="label">Client</label><select className="input" value={value} onChange={(e) => onChange(e.target.value)}><option value="">Sélectionner</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom} {c.prenom || ''}</option>)}</select></div>; }
function CrmForm({ title, children, onSubmit, saving }) { return <form onSubmit={onSubmit} className="card space-y-4 p-4"><h2 className="font-semibold text-gray-900">{title}</h2>{children}<button disabled={saving} className="btn-primary"><Target size={16} /> Enregistrer</button></form>; }
function RelancesTable({ rows, onClose, saving }) { return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Relances</h2></div><div className="table-container"><table className="table text-sm"><thead><tr><th>Client</th><th>Sujet</th><th>Date</th><th>Action</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{r.client_nom}</td><td>{r.sujet}</td><td>{formatDate(r.date_prevue)}</td><td>{r.statut !== 'TERMINEE' && <button disabled={saving} className="btn-secondary btn-sm" onClick={() => onClose(r.id)}><CheckCircle2 size={14} /> OK</button>}</td></tr>)}</tbody></table></div></div>; }
function OpportunitesTable({ rows, onUpdate, saving }) { return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Opportunités</h2></div><div className="table-container"><table className="table text-sm"><thead><tr><th>Client</th><th>Titre</th><th className="text-right">Montant</th><th>Statut</th><th></th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{r.client_nom}</td><td>{r.titre}</td><td className="text-right">{formatMontant(r.montant_estime)}</td><td><span className="badge badge-gray">{r.statut}</span></td><td>{r.statut === 'OUVERTE' && <div className="flex gap-2"><button disabled={saving} className="btn-secondary btn-sm" onClick={() => onUpdate(r.id, 'GAGNEE')}>Gagnée</button><button disabled={saving} className="btn-secondary btn-sm" onClick={() => onUpdate(r.id, 'PERDUE')}>Perdue</button></div>}</td></tr>)}</tbody></table></div></div>; }
function SimpleTable({ title, headers, rows }) { return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">{title}</h2></div><div className="table-container"><table className="table text-sm"><thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row, idx) => <tr key={idx}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody></table></div></div>; }
function HistoryTable({ client, rows }) { return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Historique complet {client ? `- ${client.nom}` : ''}</h2></div><div className="table-container"><table className="table text-sm"><thead><tr><th>Date</th><th>Type</th><th>Titre</th><th>Statut</th><th className="text-right">Montant</th></tr></thead><tbody>{rows.length === 0 ? <tr><td colSpan={5} className="text-center text-gray-500">Sélectionnez un client</td></tr> : rows.map((r, idx) => <tr key={idx}><td>{formatDate(r.date)}</td><td>{r.type}</td><td>{r.titre}</td><td>{r.statut || '-'}</td><td className="text-right">{r.montant != null ? formatMontant(r.montant) : '-'}</td></tr>)}</tbody></table></div></div>; }
