import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, Plus, RefreshCcw, ShieldCheck, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import qualiteApi from '../api/qualite';
import bonsReceptionApi from '../api/bonsReception';
import { produitsApi } from '../api/produits';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { formatDate } from '../utils/formatters';

const emptyControle = { bon_reception_id: '', resultat: 'ACCEPTE', controleur: '', date_controle: new Date().toISOString().slice(0, 10), notes: '', non_conformites: [] };
const emptyNc = { produit_id: '', type: 'RECEPTION', gravite: 'MINEURE', description: '', decision: '' };
const emptyAction = { non_conformite_id: '', titre: '', responsable: '', date_echeance: '', description: '' };
const emptyDocument = { controle_id: '', non_conformite_id: '', titre: '', type_document: '', chemin: '', notes: '' };

export default function QualitePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [receptions, setReceptions] = useState([]);
  const [products, setProducts] = useState([]);
  const [controles, setControles] = useState([]);
  const [nonConformites, setNonConformites] = useState([]);
  const [actions, setActions] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [controleForm, setControleForm] = useState(emptyControle);
  const [actionForm, setActionForm] = useState(emptyAction);
  const [documentForm, setDocumentForm] = useState(emptyDocument);
  const [closeAction, setCloseAction] = useState({ id: '', resultat: '' });

  const loadData = async () => {
    setLoading(true);
    try {
      const [receptionsRes, productsRes, controlesRes, ncRes, actionsRes, docsRes] = await Promise.all([
        bonsReceptionApi.getAll({ page: 1, page_size: 100 }),
        produitsApi.getAll({ page: 1, page_size: 500, actif: true }),
        qualiteApi.getControles(),
        qualiteApi.getNonConformites(),
        qualiteApi.getActions(),
        qualiteApi.getDocuments(),
      ]);
      setReceptions(receptionsRes?.data?.data || receptionsRes?.data || []);
      setProducts(productsRes?.data?.data || []);
      setControles(controlesRes?.data || []);
      setNonConformites(ncRes?.data || []);
      setActions(actionsRes?.data || []);
      setDocuments(docsRes?.data || []);
    } catch (error) {
      toast.error(error?.message || 'Erreur lors du chargement qualité');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const openNc = useMemo(() => nonConformites.filter((item) => item.statut === 'OUVERTE'), [nonConformites]);
  const pendingActions = useMemo(() => actions.filter((item) => item.statut !== 'TERMINEE'), [actions]);

  const addNc = () => setControleForm((prev) => ({ ...prev, non_conformites: [...prev.non_conformites, emptyNc], resultat: prev.resultat === 'ACCEPTE' ? 'ACCEPTE_RESERVE' : prev.resultat }));
  const removeNc = (index) => setControleForm((prev) => ({ ...prev, non_conformites: prev.non_conformites.filter((_, idx) => idx !== index) }));
  const updateNc = (index, key, value) => setControleForm((prev) => ({ ...prev, non_conformites: prev.non_conformites.map((item, idx) => idx === index ? { ...item, [key]: value } : item) }));

  const saveControle = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await qualiteApi.createControle(controleForm);
      toast.success('Contrôle qualité enregistré');
      setControleForm(emptyControle);
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur contrôle qualité');
    } finally {
      setSaving(false);
    }
  };

  const saveAction = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await qualiteApi.createAction(actionForm);
      toast.success('Action corrective créée');
      setActionForm(emptyAction);
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur action corrective');
    } finally {
      setSaving(false);
    }
  };

  const finishAction = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await qualiteApi.closeAction(closeAction);
      toast.success('Action corrective terminée');
      setCloseAction({ id: '', resultat: '' });
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur clôture action');
    } finally {
      setSaving(false);
    }
  };

  const saveDocument = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await qualiteApi.createDocument(documentForm);
      toast.success('Document qualité ajouté');
      setDocumentForm(emptyDocument);
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur document qualité');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><ShieldCheck size={24} className="text-primary-600" /> Qualité</h1>
          <p className="mt-1 text-sm text-gray-500">Contrôle réception, non-conformités, actions correctives et documents qualité.</p>
        </div>
        <button onClick={loadData} className="btn-secondary"><RefreshCcw size={16} /> Actualiser</button>
      </div>

      {loading ? <LoadingSpinner /> : <>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <form onSubmit={saveControle} className="card overflow-hidden">
            <div className="border-b border-gray-100 bg-primary-50 p-4"><h2 className="font-semibold text-primary-900">Contrôle réception</h2></div>
            <div className="space-y-4 p-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Select label="Bon de réception" value={controleForm.bon_reception_id} onChange={(value) => setControleForm((prev) => ({ ...prev, bon_reception_id: value }))} options={receptions.map((item) => ({ value: item.id, label: item.numero }))} />
                <Select label="Résultat" value={controleForm.resultat} onChange={(value) => setControleForm((prev) => ({ ...prev, resultat: value }))} options={[{ value: 'ACCEPTE', label: 'Accepté' }, { value: 'ACCEPTE_RESERVE', label: 'Accepté avec réserve' }, { value: 'REFUSE', label: 'Refusé' }, { value: 'EN_ATTENTE', label: 'En attente' }]} />
                <Input label="Contrôleur" value={controleForm.controleur} onChange={(value) => setControleForm((prev) => ({ ...prev, controleur: value }))} />
                <Input label="Date contrôle" type="date" value={controleForm.date_controle} onChange={(value) => setControleForm((prev) => ({ ...prev, date_controle: value }))} />
              </div>
              <textarea className="input min-h-[80px]" value={controleForm.notes} onChange={(e) => setControleForm((prev) => ({ ...prev, notes: e.target.value }))} placeholder="Notes contrôle" />
              <div className="space-y-3">
                <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-gray-700">Non-conformités</h3><button type="button" className="btn-secondary btn-sm" onClick={addNc}><Plus size={14} /> NC</button></div>
                {controleForm.non_conformites.map((nc, index) => <div key={index} className="grid grid-cols-1 gap-3 rounded-xl border border-gray-100 p-3 md:grid-cols-12">
                  <select className="input md:col-span-4" value={nc.produit_id} onChange={(e) => updateNc(index, 'produit_id', e.target.value)}><option value="">Produit concerné</option>{products.map((p) => <option key={p.id} value={p.id}>{p.reference} - {p.nom}</option>)}</select>
                  <select className="input md:col-span-2" value={nc.gravite} onChange={(e) => updateNc(index, 'gravite', e.target.value)}><option value="MINEURE">Mineure</option><option value="MAJEURE">Majeure</option><option value="CRITIQUE">Critique</option></select>
                  <input className="input md:col-span-5" value={nc.description} onChange={(e) => updateNc(index, 'description', e.target.value)} placeholder="Description NC" />
                  <button type="button" className="rounded-lg text-danger-600 hover:bg-danger-50 md:col-span-1" onClick={() => removeNc(index)}><Trash2 size={16} /></button>
                </div>)}
              </div>
              <button disabled={saving} className="btn-primary"><ShieldCheck size={16} /> Enregistrer contrôle</button>
            </div>
          </form>

          <div className="space-y-6">
            <form onSubmit={saveAction} className="card p-4 space-y-4">
              <h2 className="font-semibold text-gray-900">Action corrective</h2>
              <Select label="Non-conformité" value={actionForm.non_conformite_id} onChange={(value) => setActionForm((prev) => ({ ...prev, non_conformite_id: value }))} options={openNc.map((item) => ({ value: item.id, label: `NC-${item.id} - ${item.description.slice(0, 60)}` }))} />
              <Input label="Titre" value={actionForm.titre} onChange={(value) => setActionForm((prev) => ({ ...prev, titre: value }))} />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2"><Input label="Responsable" value={actionForm.responsable} onChange={(value) => setActionForm((prev) => ({ ...prev, responsable: value }))} /><Input label="Échéance" type="date" value={actionForm.date_echeance} onChange={(value) => setActionForm((prev) => ({ ...prev, date_echeance: value }))} /></div>
              <textarea className="input min-h-[70px]" value={actionForm.description} onChange={(e) => setActionForm((prev) => ({ ...prev, description: e.target.value }))} placeholder="Description action" />
              <button disabled={saving} className="btn-primary"><Plus size={16} /> Créer action</button>
            </form>

            <form onSubmit={saveDocument} className="card p-4 space-y-4">
              <h2 className="font-semibold text-gray-900">Document qualité</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2"><Select label="Contrôle" value={documentForm.controle_id} onChange={(value) => setDocumentForm((prev) => ({ ...prev, controle_id: value }))} options={controles.map((item) => ({ value: item.id, label: item.numero }))} /><Select label="Non-conformité" value={documentForm.non_conformite_id} onChange={(value) => setDocumentForm((prev) => ({ ...prev, non_conformite_id: value }))} options={nonConformites.map((item) => ({ value: item.id, label: `NC-${item.id}` }))} /></div>
              <Input label="Titre" value={documentForm.titre} onChange={(value) => setDocumentForm((prev) => ({ ...prev, titre: value }))} />
              <Input label="Chemin / référence fichier" value={documentForm.chemin} onChange={(value) => setDocumentForm((prev) => ({ ...prev, chemin: value }))} />
              <button disabled={saving} className="btn-primary"><FileText size={16} /> Ajouter document</button>
            </form>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2"><ControlesTable rows={controles} /><NcTable rows={nonConformites} /></div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2"><ActionsTable rows={actions} closeAction={closeAction} setCloseAction={setCloseAction} onSubmit={finishAction} saving={saving} /><DocumentsTable rows={documents} /></div>
      </>}
    </div>
  );
}

function Input({ label, value, onChange, type = 'text' }) { return <div><label className="label">{label}</label><input className="input" type={type} value={value} onChange={(e) => onChange(e.target.value)} /></div>; }
function Select({ label, value, onChange, options }) { return <div><label className="label">{label}</label><select className="input" value={value} onChange={(e) => onChange(e.target.value)}><option value="">Sélectionner</option>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>; }
function ControlesTable({ rows }) { return <Table title="Contrôles réception" headers={['N°', 'Réception', 'Résultat', 'NC']} rows={rows.map((r) => [r.numero, r.bon_reception_numero || '-', r.resultat, r.non_conformites_count])} />; }
function NcTable({ rows }) { return <Table title="Non-conformités" headers={['Date', 'Produit', 'Gravité', 'Statut']} rows={rows.map((r) => [formatDate(r.created_at), r.produit_reference ? `${r.produit_reference} - ${r.produit_nom}` : '-', r.gravite, r.statut])} />; }
function DocumentsTable({ rows }) { return <Table title="Documents qualité" headers={['Titre', 'Contrôle', 'Chemin']} rows={rows.map((r) => [r.titre, r.controle_numero || `NC-${r.non_conformite_id || '-'}`, r.chemin || '-'])} />; }
function ActionsTable({ rows, closeAction, setCloseAction, onSubmit, saving }) { return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Actions correctives</h2></div><div className="table-container"><table className="table text-sm"><thead><tr><th>Titre</th><th>Responsable</th><th>Statut</th><th>Clôture</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{r.titre}</td><td>{r.responsable || '-'}</td><td><span className="badge badge-gray">{r.statut}</span></td><td>{r.statut !== 'TERMINEE' && <form onSubmit={onSubmit} className="flex gap-2"><input className="input h-9" value={closeAction.id === r.id ? closeAction.resultat : ''} onFocus={() => setCloseAction({ id: r.id, resultat: '' })} onChange={(e) => setCloseAction({ id: r.id, resultat: e.target.value })} placeholder="Résultat" /><button disabled={saving || closeAction.id !== r.id} className="btn-secondary btn-sm"><CheckCircle2 size={14} /></button></form>}</td></tr>)}</tbody></table></div></div>; }
function Table({ title, headers, rows }) { return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">{title}</h2></div><div className="table-container"><table className="table text-sm"><thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.length === 0 ? <tr><td colSpan={headers.length} className="text-center text-gray-500">Aucune donnée</td></tr> : rows.map((row, idx) => <tr key={idx}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody></table></div></div>; }
