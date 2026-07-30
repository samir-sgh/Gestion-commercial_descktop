import { useEffect, useRef, useState } from 'react';
import { ClipboardList, Plus, RefreshCw, Save, CheckCircle2, Pencil, X, Barcode } from 'lucide-react';
import toast from 'react-hot-toast';
import { inventaireApi, stockApi } from '../api/produits';
import referentielApi from '../api/referentiel';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { cn } from '../lib/utils';

const emptySessionForm = {
  depot_id: '',
  notes: '',
};

const emptyLineForm = {
  produit_id: '',
  quantite_comptee: '',
};

const formatDate = (value) => {
  if (!value) return '-';

  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
};

const formatQuantity = (value) => Number(value || 0).toLocaleString('fr-FR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
});

export default function InventairePage() {
  const [sessions, setSessions] = useState([]);
  const [depots, setDepots] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [sessionForm, setSessionForm] = useState(emptySessionForm);
  const [editSessionForm, setEditSessionForm] = useState({ id: '', depot_id: '', notes: '' });
  const [lineForm, setLineForm] = useState(emptyLineForm);
  const [scanCode, setScanCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [savingSession, setSavingSession] = useState(false);
  const [savingEditSession, setSavingEditSession] = useState(false);
  const [savingLine, setSavingLine] = useState(false);
  const [validating, setValidating] = useState(false);
  const [editingSession, setEditingSession] = useState(false);
  const quantityInputRef = useRef(null);

  const loadSessions = async () => {
    const response = await inventaireApi.getSessions();
    const data = response?.data || [];
    setSessions(data);

    if (!selectedId && data.length > 0) {
      setSelectedId(data[0].id);
    }
  };

  const loadDepots = async () => {
    const data = await referentielApi.getDepots();
    setDepots(Array.isArray(data) ? data : []);
  };

  const loadProducts = async (depotId) => {
    if (!depotId) {
      setProducts([]);
      return;
    }

    const response = await stockApi.getOverview({ depot_id: depotId });
    setProducts(response?.data?.data || []);
  };

  const loadInitialData = async () => {
    setLoading(true);
    try {
      await Promise.all([loadDepots(), loadSessions()]);
    } catch (error) {
      toast.error('Erreur lors du chargement de l’inventaire');
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (id) => {
    if (!id) {
      setDetail(null);
      return;
    }

    setDetailLoading(true);
    try {
      const response = await inventaireApi.getDetail(id);
      setDetail(response?.data || null);
      setEditingSession(false);
      await loadProducts(response?.data?.session?.depot_id);
    } catch (error) {
      toast.error(typeof error === 'string' ? error : 'Erreur lors du chargement de la session');
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    loadDetail(selectedId);
  }, [selectedId]);

  const handleCreateSession = async (event) => {
    event.preventDefault();

    if (!sessionForm.depot_id) {
      toast.error('Choisissez un dépôt');
      return;
    }

    setSavingSession(true);
    try {
      const response = await inventaireApi.createSession(sessionForm);
      toast.success('Session d’inventaire créée');
      setSessionForm(emptySessionForm);
      await loadSessions();
      setSelectedId(response?.data || null);
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors de la création');
    } finally {
      setSavingSession(false);
    }
  };

  const handleSaveLine = async (event) => {
    event.preventDefault();

    if (!selectedId || !lineForm.produit_id) {
      toast.error('Choisissez un produit');
      return;
    }

    if (Number(lineForm.quantite_comptee || 0) < 0) {
      toast.error('La quantité comptée ne peut pas être négative');
      return;
    }

    setSavingLine(true);
    try {
      await inventaireApi.upsertLigne({
        session_id: selectedId,
        produit_id: lineForm.produit_id,
        quantite_comptee: lineForm.quantite_comptee,
      });
      toast.success('Ligne enregistrée');
      setLineForm(emptyLineForm);
      await loadDetail(selectedId);
      await loadSessions();
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors de l’enregistrement');
    } finally {
      setSavingLine(false);
    }
  };

  const handleScanSubmit = async (event) => {
    event.preventDefault();

    const code = scanCode.trim();
    if (!code) {
      toast.error('Scannez ou saisissez un code-barres');
      return;
    }

    if (!currentSession?.depot_id) {
      toast.error('Sélectionnez une session d’inventaire');
      return;
    }

    try {
      const response = await stockApi.getOverview({
        depot_id: currentSession.depot_id,
        search: code,
      });
      const results = response?.data?.data || [];
      const exactMatch = results.find((product) => product.reference?.toLowerCase() === code.toLowerCase());
      const product = exactMatch || (results.length === 1 ? results[0] : null);

      if (!product) {
        toast.error(results.length > 1 ? 'Plusieurs produits trouvés, choisissez dans la liste' : 'Produit introuvable');
        return;
      }

      setLineForm((prev) => ({
        ...prev,
        produit_id: String(product.produit_id),
      }));
      setScanCode('');
      toast.success(`Produit sélectionné: ${product.nom}`);
      setTimeout(() => quantityInputRef.current?.focus(), 0);
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors du scan');
    }
  };

  const startEditSession = () => {
    if (!currentSession) return;

    setEditSessionForm({
      id: currentSession.id,
      depot_id: String(currentSession.depot_id || ''),
      notes: currentSession.notes || '',
    });
    setEditingSession(true);
  };

  const handleUpdateSession = async (event) => {
    event.preventDefault();

    if (!editSessionForm.depot_id) {
      toast.error('Choisissez un dépôt');
      return;
    }

    setSavingEditSession(true);
    try {
      await inventaireApi.updateSession(editSessionForm);
      toast.success('Session modifiée');
      setEditingSession(false);
      await loadSessions();
      await loadDetail(selectedId);
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors de la modification');
    } finally {
      setSavingEditSession(false);
    }
  };

  const handleValidate = async () => {
    if (!selectedId || !window.confirm('Valider cet inventaire et ajuster le stock ?')) {
      return;
    }

    setValidating(true);
    try {
      await inventaireApi.validateSession(selectedId);
      toast.success('Inventaire validé et stock ajusté');
      await loadSessions();
      await loadDetail(selectedId);
    } catch (error) {
      toast.error(typeof error === 'string' ? error : error?.message || 'Erreur lors de la validation');
    } finally {
      setValidating(false);
    }
  };

  const currentSession = detail?.session;
  const isDraft = currentSession?.statut === 'BROUILLON';

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inventaire physique</h1>
          <p className="mt-1 text-sm text-gray-500">Comptez le stock réel par dépôt, comparez les écarts puis validez les ajustements.</p>
        </div>
        <button onClick={loadInitialData} className="btn-secondary">
          <RefreshCw size={16} /> Actualiser
        </button>
      </div>

      {loading ? <LoadingSpinner /> : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_1fr]">
          <div className="space-y-4">
            <form onSubmit={handleCreateSession} className="card p-4">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <Plus size={18} />
                </div>
                <div>
                  <h2 className="font-bold text-gray-900">Nouvelle session</h2>
                  <p className="text-xs text-gray-500">Choisissez le dépôt à inventorier.</p>
                </div>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="label">Dépôt</label>
                  <select value={sessionForm.depot_id} onChange={(event) => setSessionForm((prev) => ({ ...prev, depot_id: event.target.value }))} className="input">
                    <option value="">Sélectionner...</option>
                    {depots.map((depot) => <option key={depot.id} value={depot.id}>{depot.nom}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Notes</label>
                  <textarea value={sessionForm.notes} onChange={(event) => setSessionForm((prev) => ({ ...prev, notes: event.target.value }))} className="input min-h-[80px]" placeholder="Ex: inventaire fin de mois" />
                </div>
                <button type="submit" disabled={savingSession} className="btn-primary w-full justify-center">
                  <Plus size={16} /> {savingSession ? 'Création...' : 'Créer session'}
                </button>
              </div>
            </form>

            <div className="card overflow-hidden">
              <div className="border-b border-gray-100 p-4">
                <h2 className="font-bold text-gray-900">Sessions</h2>
              </div>
              <div className="max-h-[520px] overflow-y-auto custom-scrollbar divide-y divide-gray-100">
                {sessions.length === 0 ? (
                  <div className="p-6 text-center text-sm text-gray-500">Aucune session créée.</div>
                ) : sessions.map((session) => (
                  <button key={session.id} onClick={() => setSelectedId(session.id)} className={cn('block w-full p-4 text-left transition-colors hover:bg-gray-50', selectedId === session.id && 'bg-primary-50')}>
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold text-gray-900">INV-{session.id}</p>
                      <span className={cn('badge', session.statut === 'VALIDE' ? 'badge-success' : 'badge-warning')}>{session.statut}</span>
                    </div>
                    <p className="mt-1 text-sm text-gray-600">{session.depot_nom || 'Dépôt'}</p>
                    <p className="mt-1 text-xs text-gray-500">{formatDate(session.created_at)} · {session.lignes_count} lignes · {session.ecarts_count} écarts</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {!currentSession ? (
              <div className="card p-12 text-center">
                <ClipboardList size={48} className="mx-auto mb-4 text-gray-300" />
                <h3 className="mb-2 text-lg font-semibold text-gray-700">Sélectionnez ou créez une session</h3>
                <p className="text-sm text-gray-500">Une session correspond à un comptage réel sur un dépôt.</p>
              </div>
            ) : detailLoading ? <LoadingSpinner /> : (
              <>
                <div className="card p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex items-center gap-3">
                        <h2 className="text-xl font-bold text-gray-900">INV-{currentSession.id}</h2>
                        <span className={cn('badge', currentSession.statut === 'VALIDE' ? 'badge-success' : 'badge-warning')}>{currentSession.statut}</span>
                      </div>
                      <p className="mt-1 text-sm text-gray-500">Dépôt: {currentSession.depot_nom || '-'} · Créée le {formatDate(currentSession.created_at)}</p>
                      {currentSession.notes && <p className="mt-2 text-sm text-gray-600">{currentSession.notes}</p>}
                    </div>
                    {isDraft && (
                      <div className="flex flex-wrap gap-2">
                        <button onClick={startEditSession} className="btn-secondary">
                          <Pencil size={16} /> Modifier
                        </button>
                        <button onClick={handleValidate} disabled={validating || !detail?.lignes?.length} className="btn-primary">
                          <CheckCircle2 size={16} /> {validating ? 'Validation...' : 'Valider ajustements'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {isDraft && editingSession && (
                  <form onSubmit={handleUpdateSession} className="card p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h3 className="font-bold text-gray-900">Modifier la session brouillon</h3>
                      <button type="button" onClick={() => setEditingSession(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                        <X size={17} />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-[240px_1fr_auto] md:items-end">
                      <div>
                        <label className="label">Dépôt</label>
                        <select value={editSessionForm.depot_id} onChange={(event) => setEditSessionForm((prev) => ({ ...prev, depot_id: event.target.value }))} className="input">
                          <option value="">Sélectionner...</option>
                          {depots.map((depot) => <option key={depot.id} value={depot.id}>{depot.nom}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="label">Notes</label>
                        <input value={editSessionForm.notes} onChange={(event) => setEditSessionForm((prev) => ({ ...prev, notes: event.target.value }))} className="input" />
                      </div>
                      <button type="submit" disabled={savingEditSession} className="btn-primary justify-center">
                        <Save size={16} /> {savingEditSession ? '...' : 'Sauvegarder'}
                      </button>
                    </div>
                    {currentSession.lignes_count > 0 && (
                      <p className="mt-3 text-xs text-warning-700">Le dépôt ne peut plus être changé après saisie des lignes. Les notes restent modifiables.</p>
                    )}
                  </form>
                )}

                {isDraft && (
                  <div className="card p-4 space-y-4">
                    <form onSubmit={handleScanSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto] md:items-end">
                      <div>
                        <label className="label">Scan code-barres / référence</label>
                        <div className="relative">
                          <Barcode size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                          <input value={scanCode} onChange={(event) => setScanCode(event.target.value)} className="input pl-11" placeholder="Scanner ici puis Entrée" autoComplete="off" />
                        </div>
                      </div>
                      <button type="submit" className="btn-secondary justify-center">
                        <Barcode size={16} /> Chercher
                      </button>
                    </form>

                    <form onSubmit={handleSaveLine} className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_180px_auto] md:items-end">
                      <div>
                        <label className="label">Produit</label>
                        <select value={lineForm.produit_id} onChange={(event) => setLineForm((prev) => ({ ...prev, produit_id: event.target.value }))} className="input">
                          <option value="">Sélectionner un produit...</option>
                          {products.map((product) => (
                            <option key={product.produit_id} value={product.produit_id}>
                              {product.reference ? `${product.reference} - ` : ''}{product.nom} (système: {formatQuantity(product.quantite)})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="label">Quantité réelle</label>
                        <input ref={quantityInputRef} type="number" min="0" step="0.001" value={lineForm.quantite_comptee} onChange={(event) => setLineForm((prev) => ({ ...prev, quantite_comptee: event.target.value }))} className="input" />
                      </div>
                      <button type="submit" disabled={savingLine} className="btn-primary justify-center">
                        <Save size={16} /> {savingLine ? '...' : 'Enregistrer'}
                      </button>
                    </form>
                  </div>
                )}

                <div className="card overflow-hidden">
                  <div className="table-container">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Référence</th>
                          <th>Produit</th>
                          <th className="text-right">Stock système</th>
                          <th className="text-right">Stock réel</th>
                          <th className="text-right">Écart</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail?.lignes?.length ? detail.lignes.map((ligne) => (
                          <tr key={ligne.id}>
                            <td className="font-medium text-gray-700">{ligne.produit_reference || '-'}</td>
                            <td>{ligne.produit_nom}</td>
                            <td className="text-right">{formatQuantity(ligne.quantite_systeme)}</td>
                            <td className="text-right font-semibold">{formatQuantity(ligne.quantite_comptee)}</td>
                            <td className={cn('text-right font-bold', ligne.ecart > 0 ? 'text-success-700' : ligne.ecart < 0 ? 'text-danger-700' : 'text-gray-500')}>
                              {ligne.ecart > 0 ? '+' : ''}{formatQuantity(ligne.ecart)}
                            </td>
                          </tr>
                        )) : (
                          <tr>
                            <td colSpan="5" className="py-10 text-center text-gray-400">Aucune ligne comptée.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
