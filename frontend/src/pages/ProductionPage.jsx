import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Factory, Plus, RefreshCcw, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import productionApi from '../api/production';
import { produitsApi } from '../api/produits';
import referentielApi from '../api/referentiel';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { formatDate, formatMontant } from '../utils/formatters';

const emptyBom = { produit_fini_id: '', nom: '', quantite_base: 1, lignes: [{ composant_id: '', quantite: 1, cout_unitaire: '' }] };
const emptyOrdre = { bom_id: '', depot_id: '', quantite: 1, date_prevue: '', notes: '' };

export default function ProductionPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [products, setProducts] = useState([]);
  const [depots, setDepots] = useState([]);
  const [boms, setBoms] = useState([]);
  const [ordres, setOrdres] = useState([]);
  const [bomForm, setBomForm] = useState(emptyBom);
  const [ordreForm, setOrdreForm] = useState(emptyOrdre);
  const [selectedOrdre, setSelectedOrdre] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [productsRes, depotsRes, bomsRes, ordresRes] = await Promise.all([
        produitsApi.getAll({ page: 1, page_size: 500, actif: true }),
        referentielApi.getDepots(),
        productionApi.getBoms(),
        productionApi.getOrdres(),
      ]);
      setProducts(productsRes?.data?.data || []);
      setDepots(Array.isArray(depotsRes) ? depotsRes : []);
      setBoms(bomsRes?.data || []);
      setOrdres(ordresRes?.data || []);
    } catch (error) {
      toast.error(error?.message || 'Erreur lors du chargement production');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const productMap = useMemo(() => new Map(products.map((p) => [Number(p.id), p])), [products]);
  const selectedBom = boms.find((item) => Number(item.id) === Number(ordreForm.bom_id));

  const updateBomLine = (index, key, value) => {
    setBomForm((prev) => ({
      ...prev,
      lignes: prev.lignes.map((line, idx) => {
        if (idx !== index) return line;
        const product = key === 'composant_id' ? productMap.get(Number(value)) : null;
        return { ...line, [key]: value, ...(product ? { cout_unitaire: product.prix_achat || 0 } : {}) };
      }),
    }));
  };

  const addBomLine = () => setBomForm((prev) => ({ ...prev, lignes: [...prev.lignes, { composant_id: '', quantite: 1, cout_unitaire: '' }] }));
  const removeBomLine = (index) => setBomForm((prev) => ({ ...prev, lignes: prev.lignes.filter((_, idx) => idx !== index) }));

  const handleSaveBom = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await productionApi.saveBom(bomForm);
      toast.success('Nomenclature enregistrée');
      setBomForm(emptyBom);
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur lors de la sauvegarde BOM');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateOrdre = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await productionApi.createOrdre(ordreForm);
      toast.success('Ordre de fabrication créé');
      setOrdreForm(emptyOrdre);
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur lors de la création OF');
    } finally {
      setSaving(false);
    }
  };

  const loadOrdreDetail = async (id) => {
    try {
      const response = await productionApi.getOrdre(id);
      setSelectedOrdre(response?.data || null);
    } catch (error) {
      toast.error(error?.message || 'Erreur détail OF');
    }
  };

  const validateOrdre = async (id) => {
    setSaving(true);
    try {
      await productionApi.validateOrdre(id);
      toast.success('OF validé: matières consommées et produit fini entré en stock');
      setSelectedOrdre(null);
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur validation OF');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><Factory size={24} className="text-primary-600" /> Production simple</h1>
          <p className="mt-1 text-sm text-gray-500">Nomenclatures, ordres de fabrication, consommation matières et coût de production.</p>
        </div>
        <button onClick={loadData} className="btn-secondary"><RefreshCcw size={16} /> Actualiser</button>
      </div>

      {loading ? <LoadingSpinner /> : (
        <>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <form onSubmit={handleSaveBom} className="card overflow-hidden">
              <div className="border-b border-gray-100 bg-primary-50 p-4">
                <h2 className="font-semibold text-primary-900">Nomenclature BOM</h2>
                <p className="text-xs text-primary-700">Définir les matières nécessaires pour fabriquer un produit fini.</p>
              </div>
              <div className="space-y-4 p-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="md:col-span-2">
                    <label className="label">Produit fini</label>
                    <select className="input" value={bomForm.produit_fini_id} onChange={(e) => setBomForm((prev) => ({ ...prev, produit_fini_id: e.target.value }))}>
                      <option value="">Sélectionner</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.reference} - {p.nom}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Qté base</label>
                    <input className="input" type="number" min="0.01" step="0.01" value={bomForm.quantite_base} onChange={(e) => setBomForm((prev) => ({ ...prev, quantite_base: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <label className="label">Nom BOM</label>
                  <input className="input" value={bomForm.nom} onChange={(e) => setBomForm((prev) => ({ ...prev, nom: e.target.value }))} placeholder="Ex: BOM produit fini standard" />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-gray-700">Composants</h3>
                    <button type="button" className="btn-secondary btn-sm" onClick={addBomLine}><Plus size={14} /> Ligne</button>
                  </div>
                  {bomForm.lignes.map((line, index) => (
                    <div key={index} className="grid grid-cols-1 gap-3 rounded-xl border border-gray-100 p-3 md:grid-cols-12">
                      <select className="input md:col-span-6" value={line.composant_id} onChange={(e) => updateBomLine(index, 'composant_id', e.target.value)}>
                        <option value="">Composant</option>
                        {products.filter((p) => Number(p.id) !== Number(bomForm.produit_fini_id)).map((p) => <option key={p.id} value={p.id}>{p.reference} - {p.nom}</option>)}
                      </select>
                      <input className="input md:col-span-2" type="number" min="0.01" step="0.01" value={line.quantite} onChange={(e) => updateBomLine(index, 'quantite', e.target.value)} placeholder="Qté" />
                      <input className="input md:col-span-3" type="number" min="0" step="0.01" value={line.cout_unitaire} onChange={(e) => updateBomLine(index, 'cout_unitaire', e.target.value)} placeholder="Coût U." />
                      <button type="button" className="rounded-lg text-danger-600 hover:bg-danger-50 md:col-span-1" onClick={() => removeBomLine(index)}><Trash2 size={16} /></button>
                    </div>
                  ))}
                </div>
                <button disabled={saving} className="btn-primary"><Plus size={16} /> Enregistrer BOM</button>
              </div>
            </form>

            <form onSubmit={handleCreateOrdre} className="card overflow-hidden">
              <div className="border-b border-gray-100 bg-warning-50 p-4">
                <h2 className="font-semibold text-warning-900">Ordre de fabrication</h2>
                <p className="text-xs text-warning-700">Créer un OF depuis une BOM active.</p>
              </div>
              <div className="space-y-4 p-4">
                <div>
                  <label className="label">Nomenclature</label>
                  <select className="input" value={ordreForm.bom_id} onChange={(e) => setOrdreForm((prev) => ({ ...prev, bom_id: e.target.value }))}>
                    <option value="">Sélectionner BOM</option>
                    {boms.map((bom) => <option key={bom.id} value={bom.id}>{bom.produit_reference} - {bom.nom}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="label">Dépôt</label>
                    <select className="input" value={ordreForm.depot_id} onChange={(e) => setOrdreForm((prev) => ({ ...prev, depot_id: e.target.value }))}>
                      <option value="">Sélectionner</option>
                      {depots.map((d) => <option key={d.id} value={d.id}>{d.nom}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Quantité à produire</label>
                    <input className="input" type="number" min="0.01" step="0.01" value={ordreForm.quantite} onChange={(e) => setOrdreForm((prev) => ({ ...prev, quantite: e.target.value }))} />
                  </div>
                  <div>
                    <label className="label">Date prévue</label>
                    <input className="input" type="date" value={ordreForm.date_prevue} onChange={(e) => setOrdreForm((prev) => ({ ...prev, date_prevue: e.target.value }))} />
                  </div>
                </div>
                <textarea className="input min-h-[90px]" value={ordreForm.notes} onChange={(e) => setOrdreForm((prev) => ({ ...prev, notes: e.target.value }))} placeholder="Notes production" />
                <div className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
                  Coût matière estimé: <span className="font-semibold text-gray-900">{formatMontant((selectedBom?.cout_unitaire || 0) * (Number(ordreForm.quantite || 0) / Number(selectedBom?.quantite_base || 1)))}</span>
                </div>
                <button disabled={saving} className="btn-primary"><Factory size={16} /> Créer OF</button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SimpleTable title="Nomenclatures" rows={boms} columns={[['Produit', (r) => `${r.produit_reference} - ${r.produit_nom}`], ['Qté base', (r) => r.quantite_base], ['Coût U.', (r) => formatMontant(r.cout_unitaire)]]} />
            <OrdresTable rows={ordres} onSelect={loadOrdreDetail} />
          </div>
        </>
      )}

      {selectedOrdre && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-gray-100 p-5">
              <div>
                <h2 className="text-lg font-bold text-gray-900">{selectedOrdre.ordre.numero}</h2>
                <p className="text-sm text-gray-500">{selectedOrdre.ordre.produit_reference} - {selectedOrdre.ordre.produit_nom}</p>
              </div>
              <button className="btn-secondary" onClick={() => setSelectedOrdre(null)}>Fermer</button>
            </div>
            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-4">
              <Info label="Statut" value={selectedOrdre.ordre.statut} />
              <Info label="Quantité" value={selectedOrdre.ordre.quantite} />
              <Info label="Coût production" value={formatMontant(selectedOrdre.ordre.cout_production)} />
              <Info label="Date prévue" value={formatDate(selectedOrdre.ordre.date_prevue)} />
            </div>
            <div className="table-container px-5 pb-5">
              <table className="table text-sm">
                <thead><tr><th>Composant</th><th className="text-right">Prévue</th><th className="text-right">Consommée</th><th className="text-right">Coût</th></tr></thead>
                <tbody>{selectedOrdre.lignes.map((line) => <tr key={line.id}><td>{line.composant_reference} - {line.composant_nom}</td><td className="text-right">{line.quantite_prevue}</td><td className="text-right">{line.quantite_consommee}</td><td className="text-right">{formatMontant(line.cout_total)}</td></tr>)}</tbody>
              </table>
            </div>
            {selectedOrdre.ordre.statut === 'BROUILLON' && <div className="flex justify-end border-t border-gray-100 p-5"><button disabled={saving} onClick={() => validateOrdre(selectedOrdre.ordre.id)} className="btn-primary"><CheckCircle2 size={16} /> Valider fabrication</button></div>}
          </div>
        </div>
      )}
    </div>
  );
}

function SimpleTable({ title, rows, columns }) {
  return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">{title}</h2></div><div className="table-container"><table className="table text-sm"><thead><tr>{columns.map(([label]) => <th key={label}>{label}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.id}>{columns.map(([label, render]) => <td key={label}>{render(row)}</td>)}</tr>)}</tbody></table></div></div>;
}

function OrdresTable({ rows, onSelect }) {
  return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Ordres de fabrication</h2></div><div className="table-container"><table className="table text-sm"><thead><tr><th>OF</th><th>Produit</th><th>Statut</th><th className="text-right">Coût</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} onClick={() => onSelect(row.id)} className="cursor-pointer hover:bg-gray-50"><td className="font-medium">{row.numero}</td><td>{row.produit_reference} - {row.produit_nom}</td><td><span className="badge badge-gray">{row.statut}</span></td><td className="text-right">{formatMontant(row.cout_production)}</td></tr>)}</tbody></table></div></div>;
}

function Info({ label, value }) {
  return <div className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 font-semibold text-gray-900">{value || '-'}</p></div>;
}
