import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, History, Plus, RefreshCcw, Trash2, Wrench } from 'lucide-react';
import toast from 'react-hot-toast';
import maintenanceApi from '../api/maintenance';
import { produitsApi } from '../api/produits';
import referentielApi from '../api/referentiel';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { formatDate, formatMontant } from '../utils/formatters';

const emptyEquipement = { code: '', nom: '', type: '', marque: '', modele: '', numero_serie: '', localisation: '', date_mise_service: '', notes: '' };
const emptyIntervention = { equipement_id: '', depot_id: '', type: 'PREVENTIVE', priorite: 'NORMALE', date_prevue: '', technicien: '', description: '', pieces: [{ produit_id: '', quantite: 1, cout_unitaire: '' }] };
const emptyClose = { id: '', diagnostic: '', solution: '', cout_main_oeuvre: '' };

export default function MaintenancePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [equipements, setEquipements] = useState([]);
  const [interventions, setInterventions] = useState([]);
  const [products, setProducts] = useState([]);
  const [depots, setDepots] = useState([]);
  const [equipementForm, setEquipementForm] = useState(emptyEquipement);
  const [interventionForm, setInterventionForm] = useState(emptyIntervention);
  const [selectedIntervention, setSelectedIntervention] = useState(null);
  const [history, setHistory] = useState({ equipement: null, rows: [] });
  const [closeForm, setCloseForm] = useState(emptyClose);

  const loadData = async () => {
    setLoading(true);
    try {
      const [equipementsRes, interventionsRes, productsRes, depotsRes] = await Promise.all([
        maintenanceApi.getEquipements(),
        maintenanceApi.getInterventions(),
        produitsApi.getAll({ page: 1, page_size: 500, actif: true }),
        referentielApi.getDepots(),
      ]);
      setEquipements(equipementsRes?.data || []);
      setInterventions(interventionsRes?.data || []);
      setProducts(productsRes?.data?.data || []);
      setDepots(Array.isArray(depotsRes) ? depotsRes : []);
    } catch (error) {
      toast.error(error?.message || 'Erreur lors du chargement GMAO');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const productMap = useMemo(() => new Map(products.map((product) => [Number(product.id), product])), [products]);
  const planned = interventions.filter((item) => item.statut !== 'TERMINEE');

  const handleCreateEquipement = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await maintenanceApi.createEquipement(equipementForm);
      toast.success('Équipement créé');
      setEquipementForm(emptyEquipement);
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur création équipement');
    } finally {
      setSaving(false);
    }
  };

  const updatePiece = (index, key, value) => {
    setInterventionForm((prev) => ({
      ...prev,
      pieces: prev.pieces.map((piece, idx) => {
        if (idx !== index) return piece;
        const product = key === 'produit_id' ? productMap.get(Number(value)) : null;
        return { ...piece, [key]: value, ...(product ? { cout_unitaire: product.prix_achat || 0 } : {}) };
      }),
    }));
  };

  const addPiece = () => setInterventionForm((prev) => ({ ...prev, pieces: [...prev.pieces, { produit_id: '', quantite: 1, cout_unitaire: '' }] }));
  const removePiece = (index) => setInterventionForm((prev) => ({ ...prev, pieces: prev.pieces.filter((_, idx) => idx !== index) }));

  const handleCreateIntervention = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await maintenanceApi.createIntervention(interventionForm);
      toast.success('Intervention planifiée');
      setInterventionForm(emptyIntervention);
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur création intervention');
    } finally {
      setSaving(false);
    }
  };

  const loadIntervention = async (id) => {
    try {
      const response = await maintenanceApi.getIntervention(id);
      setSelectedIntervention(response?.data || null);
      setCloseForm({ ...emptyClose, id });
    } catch (error) {
      toast.error(error?.message || 'Erreur détail intervention');
    }
  };

  const closeIntervention = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await maintenanceApi.closeIntervention(closeForm);
      toast.success('Intervention terminée et pièces consommées');
      setSelectedIntervention(null);
      setCloseForm(emptyClose);
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur clôture intervention');
    } finally {
      setSaving(false);
    }
  };

  const loadHistory = async (equipement) => {
    try {
      const response = await maintenanceApi.getHistory(equipement.id);
      setHistory({ equipement, rows: response?.data || [] });
    } catch (error) {
      toast.error(error?.message || 'Erreur historique réparations');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><Wrench size={24} className="text-primary-600" /> Maintenance / GMAO</h1>
          <p className="mt-1 text-sm text-gray-500">Équipements, interventions, planning, pièces de rechange et historique réparations.</p>
        </div>
        <button onClick={loadData} className="btn-secondary"><RefreshCcw size={16} /> Actualiser</button>
      </div>

      {loading ? <LoadingSpinner /> : (
        <>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <form onSubmit={handleCreateEquipement} className="card overflow-hidden">
              <div className="border-b border-gray-100 bg-primary-50 p-4">
                <h2 className="font-semibold text-primary-900">Fiche équipement</h2>
                <p className="text-xs text-primary-700">Créer un équipement à maintenir.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
                <Input label="Code" value={equipementForm.code} onChange={(value) => setEquipementForm((prev) => ({ ...prev, code: value }))} required />
                <Input label="Nom" value={equipementForm.nom} onChange={(value) => setEquipementForm((prev) => ({ ...prev, nom: value }))} required />
                <Input label="Type" value={equipementForm.type} onChange={(value) => setEquipementForm((prev) => ({ ...prev, type: value }))} />
                <Input label="Localisation" value={equipementForm.localisation} onChange={(value) => setEquipementForm((prev) => ({ ...prev, localisation: value }))} />
                <Input label="Marque" value={equipementForm.marque} onChange={(value) => setEquipementForm((prev) => ({ ...prev, marque: value }))} />
                <Input label="Modèle" value={equipementForm.modele} onChange={(value) => setEquipementForm((prev) => ({ ...prev, modele: value }))} />
                <Input label="N° série" value={equipementForm.numero_serie} onChange={(value) => setEquipementForm((prev) => ({ ...prev, numero_serie: value }))} />
                <Input label="Mise en service" type="date" value={equipementForm.date_mise_service} onChange={(value) => setEquipementForm((prev) => ({ ...prev, date_mise_service: value }))} />
                <textarea className="input min-h-[80px] md:col-span-2" value={equipementForm.notes} onChange={(e) => setEquipementForm((prev) => ({ ...prev, notes: e.target.value }))} placeholder="Notes" />
                <button disabled={saving} className="btn-primary md:col-span-2"><Plus size={16} /> Créer équipement</button>
              </div>
            </form>

            <form onSubmit={handleCreateIntervention} className="card overflow-hidden">
              <div className="border-b border-gray-100 bg-warning-50 p-4">
                <h2 className="font-semibold text-warning-900">Intervention</h2>
                <p className="text-xs text-warning-700">Planifier une maintenance et réserver les pièces nécessaires.</p>
              </div>
              <div className="space-y-4 p-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Select label="Équipement" value={interventionForm.equipement_id} onChange={(value) => setInterventionForm((prev) => ({ ...prev, equipement_id: value }))} options={equipements.map((e) => ({ value: e.id, label: `${e.code} - ${e.nom}` }))} />
                  <Select label="Dépôt pièces" value={interventionForm.depot_id} onChange={(value) => setInterventionForm((prev) => ({ ...prev, depot_id: value }))} options={depots.map((d) => ({ value: d.id, label: d.nom }))} />
                  <Select label="Type" value={interventionForm.type} onChange={(value) => setInterventionForm((prev) => ({ ...prev, type: value }))} options={[{ value: 'PREVENTIVE', label: 'Préventive' }, { value: 'CORRECTIVE', label: 'Corrective' }]} />
                  <Select label="Priorité" value={interventionForm.priorite} onChange={(value) => setInterventionForm((prev) => ({ ...prev, priorite: value }))} options={[{ value: 'BASSE', label: 'Basse' }, { value: 'NORMALE', label: 'Normale' }, { value: 'HAUTE', label: 'Haute' }]} />
                  <Input label="Date prévue" type="date" value={interventionForm.date_prevue} onChange={(value) => setInterventionForm((prev) => ({ ...prev, date_prevue: value }))} />
                  <Input label="Technicien" value={interventionForm.technicien} onChange={(value) => setInterventionForm((prev) => ({ ...prev, technicien: value }))} />
                </div>
                <textarea className="input min-h-[80px]" value={interventionForm.description} onChange={(e) => setInterventionForm((prev) => ({ ...prev, description: e.target.value }))} placeholder="Description intervention" />

                <div className="space-y-3">
                  <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-gray-700">Pièces de rechange</h3><button type="button" className="btn-secondary btn-sm" onClick={addPiece}><Plus size={14} /> Pièce</button></div>
                  {interventionForm.pieces.map((piece, index) => (
                    <div key={index} className="grid grid-cols-1 gap-3 rounded-xl border border-gray-100 p-3 md:grid-cols-12">
                      <select className="input md:col-span-6" value={piece.produit_id} onChange={(e) => updatePiece(index, 'produit_id', e.target.value)}><option value="">Produit/pièce</option>{products.map((p) => <option key={p.id} value={p.id}>{p.reference} - {p.nom}</option>)}</select>
                      <input className="input md:col-span-2" type="number" min="0.01" step="0.01" value={piece.quantite} onChange={(e) => updatePiece(index, 'quantite', e.target.value)} placeholder="Qté" />
                      <input className="input md:col-span-3" type="number" min="0" step="0.01" value={piece.cout_unitaire} onChange={(e) => updatePiece(index, 'cout_unitaire', e.target.value)} placeholder="Coût U." />
                      <button type="button" className="rounded-lg text-danger-600 hover:bg-danger-50 md:col-span-1" onClick={() => removePiece(index)}><Trash2 size={16} /></button>
                    </div>
                  ))}
                </div>
                <button disabled={saving} className="btn-primary"><CalendarDays size={16} /> Planifier intervention</button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <EquipementsTable rows={equipements} onHistory={loadHistory} />
            <InterventionsTable rows={interventions} onSelect={loadIntervention} />
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Planning maintenance</h2></div>
            <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
              {planned.length === 0 ? <p className="text-sm text-gray-500">Aucune intervention planifiée.</p> : planned.map((item) => <div key={item.id} className="rounded-xl border border-gray-100 p-4"><p className="font-semibold text-gray-900">{item.numero}</p><p className="text-sm text-gray-600">{item.equipement_code} - {item.equipement_nom}</p><p className="mt-2 text-xs text-gray-500">Prévue: {formatDate(item.date_prevue)} · {item.priorite}</p></div>)}
            </div>
          </div>
        </>
      )}

      {selectedIntervention && <InterventionModal data={selectedIntervention} closeForm={closeForm} setCloseForm={setCloseForm} onClose={() => setSelectedIntervention(null)} onSubmit={closeIntervention} saving={saving} />}
      {history.equipement && <HistoryModal history={history} onClose={() => setHistory({ equipement: null, rows: [] })} />}
    </div>
  );
}

function Input({ label, value, onChange, type = 'text', required = false }) {
  return <div><label className="label">{label}{required && <span className="text-danger-500"> *</span>}</label><input className="input" type={type} value={value} onChange={(e) => onChange(e.target.value)} /></div>;
}

function Select({ label, value, onChange, options }) {
  return <div><label className="label">{label}</label><select className="input" value={value} onChange={(e) => onChange(e.target.value)}><option value="">Sélectionner</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>;
}

function EquipementsTable({ rows, onHistory }) {
  return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Fiches équipements</h2></div><div className="table-container"><table className="table text-sm"><thead><tr><th>Code</th><th>Nom</th><th>Localisation</th><th>Historique</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td className="font-medium">{row.code}</td><td>{row.nom}</td><td>{row.localisation || '-'}</td><td><button className="btn-secondary btn-sm" onClick={() => onHistory(row)}><History size={14} /> Voir</button></td></tr>)}</tbody></table></div></div>;
}

function InterventionsTable({ rows, onSelect }) {
  return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Interventions</h2></div><div className="table-container"><table className="table text-sm"><thead><tr><th>N°</th><th>Équipement</th><th>Statut</th><th className="text-right">Coût</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="cursor-pointer hover:bg-gray-50" onClick={() => onSelect(row.id)}><td className="font-medium">{row.numero}</td><td>{row.equipement_code} - {row.equipement_nom}</td><td><span className="badge badge-gray">{row.statut}</span></td><td className="text-right">{formatMontant(row.cout_total)}</td></tr>)}</tbody></table></div></div>;
}

function InterventionModal({ data, closeForm, setCloseForm, onClose, onSubmit, saving }) {
  const intervention = data.intervention;
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4"><div className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-2xl bg-white shadow-2xl"><div className="flex justify-between border-b border-gray-100 p-5"><div><h2 className="text-lg font-bold text-gray-900">{intervention.numero}</h2><p className="text-sm text-gray-500">{intervention.equipement_code} - {intervention.equipement_nom}</p></div><button className="btn-secondary" onClick={onClose}>Fermer</button></div><div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-4"><Info label="Statut" value={intervention.statut} /><Info label="Type" value={intervention.type} /><Info label="Date prévue" value={formatDate(intervention.date_prevue)} /><Info label="Coût" value={formatMontant(intervention.cout_total)} /></div><div className="table-container px-5 pb-5"><table className="table text-sm"><thead><tr><th>Pièce</th><th className="text-right">Qté</th><th className="text-right">Coût</th></tr></thead><tbody>{data.pieces.map((piece) => <tr key={piece.id}><td>{piece.produit_reference} - {piece.produit_nom}</td><td className="text-right">{piece.quantite}</td><td className="text-right">{formatMontant(piece.cout_total)}</td></tr>)}</tbody></table></div>{intervention.statut !== 'TERMINEE' && <form onSubmit={onSubmit} className="space-y-4 border-t border-gray-100 p-5"><textarea className="input min-h-[80px]" value={closeForm.diagnostic} onChange={(e) => setCloseForm((prev) => ({ ...prev, diagnostic: e.target.value }))} placeholder="Diagnostic" /><textarea className="input min-h-[80px]" value={closeForm.solution} onChange={(e) => setCloseForm((prev) => ({ ...prev, solution: e.target.value }))} placeholder="Solution / réparation effectuée" /><input className="input" type="number" min="0" step="0.01" value={closeForm.cout_main_oeuvre} onChange={(e) => setCloseForm((prev) => ({ ...prev, cout_main_oeuvre: e.target.value }))} placeholder="Coût main d’œuvre" /><button disabled={saving} className="btn-primary"><CheckCircle2 size={16} /> Terminer intervention</button></form>}</div></div>;
}

function HistoryModal({ history, onClose }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4"><div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl"><div className="flex justify-between border-b border-gray-100 p-5"><div><h2 className="text-lg font-bold text-gray-900">Historique réparations</h2><p className="text-sm text-gray-500">{history.equipement.code} - {history.equipement.nom}</p></div><button className="btn-secondary" onClick={onClose}>Fermer</button></div><div className="table-container p-5"><table className="table text-sm"><thead><tr><th>Date</th><th>N°</th><th>Type</th><th>Diagnostic</th><th className="text-right">Coût</th></tr></thead><tbody>{history.rows.map((row) => <tr key={row.id}><td>{formatDate(row.date_fin || row.date_prevue)}</td><td>{row.numero}</td><td>{row.type}</td><td>{row.diagnostic || row.description || '-'}</td><td className="text-right">{formatMontant(row.cout_total)}</td></tr>)}</tbody></table></div></div></div>;
}

function Info({ label, value }) {
  return <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 font-semibold text-gray-900">{value || '-'}</p></div>;
}
