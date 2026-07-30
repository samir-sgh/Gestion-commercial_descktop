import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Search, ShoppingCart, Trash2, User, CheckCircle, Package, 
  ScanLine, Calculator, PauseCircle, PlayCircle, XCircle, FileClock, Maximize, Minimize, X, Printer
} from 'lucide-react';
import { produitsApi } from '../api/produits';
import clientsApi from '../api/clients';
import facturesApi from '../api/factures';
import caisseApi from '../api/caisse';
import useAuthStore from '../store/authStore';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';
import { formatMontant } from '../utils/formatters';
import { formatClientName } from '../utils/clientName';

export default function CaissePage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isProductPanelOpen, setIsProductPanelOpen] = useState(false);

  // Data
  const [produits, setProduits] = useState([]);
  const [clients, setClients] = useState([]);
  
  // States
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState('ALL');
  const [cart, setCart] = useState([]);
  const [selectedClient, setSelectedClient] = useState('');
  const [remiseGlobale, setRemiseGlobale] = useState(0);
  const [paymentMode, setPaymentMode] = useState('ESPECES');
  const [montantRecu, setMontantRecu] = useState('');
  const [caisseSession, setCaisseSession] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [montantOuverture, setMontantOuverture] = useState('0.00');
  const [editMontantOuverture, setEditMontantOuverture] = useState(false);
  const [montantFermeture, setMontantFermeture] = useState('');
  const [sessionBusy, setSessionBusy] = useState(false);
  const [lastReceipt, setLastReceipt] = useState(null);
  const [showSessionHistory, setShowSessionHistory] = useState(false);
  const [sessionHistory, setSessionHistory] = useState([]);
  const [sessionHistoryLoading, setSessionHistoryLoading] = useState(false);

  // POS specific states
  const [selectedLineId, setSelectedLineId] = useState(null);
  const [numpadBuffer, setNumpadBuffer] = useState('');
  const [heldTickets, setHeldTickets] = useState([]);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Refs
  const barcodeInputRef = useRef(null);

  const normalizeListResponse = (response) => response?.data?.data || response?.data || [];

  const isToday = (value) => {
    if (!value) return false;
    const date = new Date(value);
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const formatDateTime = (value) => {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '-';
    return date.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getProductSalePriceHt = (produit) => {
    const prixVenteNormal = Number(produit.prix_vente || 0);

    if (
      produit.en_promotion &&
      produit.prix_promotionnel !== null &&
      produit.prix_promotionnel !== undefined
    ) {
      return Number(produit.prix_promotionnel || 0);
    }

    const promotion = produit.promotion_active || null;
    if (promotion) {
      const prixPromotionnel = Number(promotion.prix || 0) > 0
        ? Number(promotion.prix)
        : prixVenteNormal - (prixVenteNormal * Number(promotion.pourcentage || 0)) / 100;

      if (prixPromotionnel > 0 && prixPromotionnel < prixVenteNormal) {
        return prixPromotionnel;
      }
    }

    return prixVenteNormal;
  };

  const getProductPriceTtc = (produit) => {
    const prixHt = getProductSalePriceHt(produit);
    const tva = Number(produit.tva || 0);
    return prixHt + prixHt * (tva / 100);
  };

  useEffect(() => {
    // Clock tick
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadCurrentSession = async () => {
    try {
      setSessionLoading(true);
      const res = await caisseApi.getCurrentSession();
      setCaisseSession(res?.data || null);
      const cashAttendu = res?.data?.totaux?.cash_attendu;
      if (cashAttendu !== undefined && cashAttendu !== null) {
        setMontantFermeture(Number(cashAttendu).toFixed(2));
      }
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors du chargement de la session caisse.');
    } finally {
      setSessionLoading(false);
    }
  };

  useEffect(() => {
    loadCurrentSession();
  }, []);

  const openSession = async () => {
    if (!user?.id) return toast.error('Utilisateur introuvable.');

    setSessionBusy(true);
    try {
      const res = await caisseApi.openSession({
        user_id: user.id,
        montant_ouverture: parseFloat(montantOuverture || 0),
        notes: null,
      });
      setCaisseSession(res?.data || null);
      toast.success('Session caisse ouverte.');
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors de l’ouverture de session.');
    } finally {
      setSessionBusy(false);
    }
  };

  const closeSession = async () => {
    if (!caisseSession?.session?.id) return;
    if (cart.length > 0) return toast.error('Videz ou finalisez le ticket avant de fermer la caisse.');

    setSessionBusy(true);
    try {
      await caisseApi.closeSession({
        session_id: caisseSession.session.id,
        montant_fermeture: parseFloat(montantFermeture || 0),
        notes: null,
      });
      setCaisseSession(null);
      setMontantOuverture('0.00');
      setEditMontantOuverture(false);
      setMontantFermeture('');
      toast.success('Session caisse fermée.');
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors de la fermeture de session.');
    } finally {
      setSessionBusy(false);
    }
  };

  const openSessionHistory = async () => {
    setShowSessionHistory(true);
    setSessionHistoryLoading(true);

    try {
      const response = await caisseApi.getSessions();
      const sessions = Array.isArray(response?.data) ? response.data : [];
      setSessionHistory(sessions.filter((item) => isToday(item?.session?.opened_at)));
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors du chargement des sessions.');
      setSessionHistory([]);
    } finally {
      setSessionHistoryLoading(false);
    }
  };

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [prodRes, cliRes] = await Promise.all([
          produitsApi.getAll({ limit: 1000, actif: true }),
          clientsApi.getAll({ limit: 100 })
        ]);
        setProduits(normalizeListResponse(prodRes));
        setClients(normalizeListResponse(cliRes));
      } catch (error) {
        toast.error(error?.message || 'Erreur lors du chargement des données.');
      } finally {
        setLoading(false);
      }
    };
    fetchInitialData();

    // Listen to fullscreen changes
    const onFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        toast.error(`Erreur d'activation du plein écran: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  // --- Barcode Scanner Logic ---
  const handleBarcodeScan = (code) => {
    if (!code) return;
    const cleanCode = code.trim().toLowerCase();
    const product = produits.find(p => p.reference?.toLowerCase() === cleanCode || p.code_barre?.toLowerCase() === cleanCode);
    
    if (product) {
      addToCart(product);
      toast.success(`Ajouté: ${product.nom}`, { id: 'scan-success', duration: 1000 });
    } else {
      toast.error(`Article inconnu: ${code}`, { id: 'scan-error', duration: 2000 });
    }
  };

  // Global Keydown listener for invisible scanner
  useEffect(() => {
    let buffer = '';
    let lastKeyTime = Date.now();
    
    const handleGlobalKeyDown = (e) => {
      // Ignore if currently focused in an input (we let the input handle it)
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
      
      const currentTime = Date.now();
      
      // Reset buffer if delay is too long (> 50ms implies human typing)
      if (currentTime - lastKeyTime > 50) {
        buffer = '';
      }
      
      if (e.key === 'Enter') {
        if (buffer.length >= 3) {
          handleBarcodeScan(buffer);
        }
        buffer = '';
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
      
      lastKeyTime = currentTime;
    };
    
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [produits]); // important to depend on produits so we search in updated list

  // Filtered Products for Right Panel
  const filteredProduits = useMemo(() => {
    let filtered = produits;
    if (search) {
      const lowerSearch = search.toLowerCase();
      filtered = filtered.filter(p => 
        p.nom.toLowerCase().includes(lowerSearch) || 
        (p.reference && p.reference.toLowerCase().includes(lowerSearch))
      );
    }
    if (selectedType !== 'ALL') {
      filtered = filtered.filter(p => p.type === selectedType);
    }
    return filtered;
  }, [produits, search, selectedType]);

  // --- Cart Operations ---
  const addToCart = (produit) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === produit.id);
      if (existing) {
        return prev.map(item => 
          item.id === produit.id 
            ? { ...item, quantite: item.quantite + 1 }
            : item
        );
      }
      const newItem = { 
        ...produit, 
        quantite: 1, 
        prix_unitaire_ttc: getProductPriceTtc(produit),
        tva: parseFloat(produit.tva ?? 20) || 0,
        remise: 0 
      };
      setSelectedLineId(produit.id); // Auto-select new item
      return [...prev, newItem];
    });
    setNumpadBuffer('');
  };

  const removeCartItem = (id) => {
    setCart(prev => prev.filter(item => item.id !== id));
    if(selectedLineId === id) setSelectedLineId(null);
  };

  const clearCart = () => {
    setCart([]);
    setRemiseGlobale(0);
    setSelectedLineId(null);
    setNumpadBuffer('');
    setPaymentMode('ESPECES');
    setMontantRecu('');
  };

  // --- Numpad Logic ---
  const handleNumpadDigit = (digit) => {
    setNumpadBuffer(prev => prev + digit);
  };

  const handleNumpadClear = () => {
    setNumpadBuffer('');
  };

  const handleNumpadBackspace = () => {
    setNumpadBuffer(prev => prev.slice(0, -1));
  };

  const applyNumpadToLine = (field) => {
    if (!selectedLineId) {
       toast('Sélectionnez une ligne dans le ticket d\'abord', { icon: '👆' });
       return;
    }
    if (numpadBuffer === '') return;
    
    const value = parseFloat(numpadBuffer);
    if (isNaN(value)) return;

    setCart(prev => prev.map(item => {
      if (item.id === selectedLineId) {
        if (field === 'quantite' && value <= 0) return item;
        return { 
          ...item, 
          [field]: field === 'remise' ? Math.min(100, Math.max(0, value)) : value 
        };
      }
      return item;
    }));
    setNumpadBuffer('');
  };

  // --- Actions Logic ---
  const holdTicket = () => {
    if(cart.length === 0) return toast.error('Ticket vide');
    setHeldTickets(prev => [...prev, { id: Date.now(), cart, client: selectedClient, date: new Date() }]);
    clearCart();
    toast.success('Ticket mis en attente');
  };

  const recallTicket = () => {
    if(heldTickets.length === 0) return toast.error('Aucun ticket en attente');
    const ticket = heldTickets[heldTickets.length - 1]; // pop last
    setCart(ticket.cart);
    setSelectedClient(ticket.client);
    setHeldTickets(prev => prev.slice(0, -1));
    toast.success('Ticket rappelé');
  };

  const handlePrintReceipt = () => {
    if (!lastReceipt) return;
    window.print();
  };

  // Calculations
  const subTotalTtc = cart.reduce((acc, item) => 
    acc + (item.quantite * item.prix_unitaire_ttc * (1 - item.remise / 100)), 0
  );
  
  const totalRemiseGlobale = subTotalTtc * (remiseGlobale / 100);
  const totalTtc = subTotalTtc - totalRemiseGlobale;
  const subTotalHt = cart.reduce((acc, item) => {
    const tvaRate = parseFloat(item.tva || 0);
    const lineTtc = item.quantite * item.prix_unitaire_ttc * (1 - item.remise / 100);
    return acc + (lineTtc / (1 + tvaRate / 100));
  }, 0);
  const totalHtApresGlobal = subTotalHt * (1 - remiseGlobale / 100);
  const tva = totalTtc - totalHtApresGlobal;
  const montantRecuNum = parseFloat(montantRecu || 0);
  const monnaieARendre = paymentMode === 'ESPECES' ? Math.max(0, montantRecuNum - totalTtc) : 0;
  const manqueAPayer = paymentMode === 'ESPECES' ? Math.max(0, totalTtc - montantRecuNum) : 0;
  const quickCashAmounts = [
    totalTtc,
    Math.ceil(totalTtc / 10) * 10,
    Math.ceil(totalTtc / 50) * 50,
    Math.ceil(totalTtc / 100) * 100,
  ].filter((amount, index, values) => amount > 0 && values.indexOf(amount) === index);

  // Validation
  const handleValidate = async () => {
    if (!caisseSession?.session?.id) return toast.error('Ouvrez une session caisse avant de vendre.');
    if (cart.length === 0) return toast.error('Le ticket est vide.');
    const clientId = selectedClient ? parseInt(selectedClient, 10) : clients[0]?.id;

    if (!clientId) {
      return toast.error('Aucun client disponible. Créez un client comptoir avant de valider.');
    }

    if (paymentMode === 'ESPECES' && montantRecuNum < totalTtc) {
      return toast.error('Le montant reçu est inférieur au total à payer.');
    }
    
    setSaving(true);
    try {
      const receiptCart = cart.map(item => ({ ...item }));
      const receiptClient = clients.find(client => client.id === clientId);
      const payload = {
        client_id: clientId,
        type: 'FACTURE',
        date_emission: new Date().toISOString().split('T')[0],
        date_echeance: new Date().toISOString().split('T')[0],
        remise_globale: parseFloat(remiseGlobale || 0),
        notes_client: 'Vente comptoir direct (Logiciel de Caisse)',
        lignes: cart.map(item => {
          const tvaRate = parseFloat(item.tva || 0);
          const prixUnitaireTtc = parseFloat(item.prix_unitaire_ttc || 0);
          return {
            produit_id: item.id,
            description: item.nom,
            quantite: parseFloat(item.quantite),
            prix_unitaire_ttc: prixUnitaireTtc,
            remise: parseFloat(item.remise || 0),
            tva: tvaRate,
          };
        })
      };

      const res = await facturesApi.create(payload);
      const factureId = res?.data?.id;

      if (factureId) {
        await facturesApi.addPaiement(factureId, {
          montant: totalTtc,
          mode: paymentMode,
          reference: null,
          date: new Date().toISOString().split('T')[0],
          caisse_session_id: caisseSession.session.id,
          notes: paymentMode === 'ESPECES'
            ? `Paiement comptoir direct. Reçu: ${montantRecuNum.toFixed(2)} DH. Monnaie: ${monnaieARendre.toFixed(2)} DH.`
            : 'Paiement comptoir direct',
        });
      }

      toast.success('Paiement validé avec succès !', { duration: 3000 });
      setLastReceipt({
        factureId,
        numero: factureId ? `FAC-${factureId}` : 'Ticket',
        date: new Date(),
        sessionId: caisseSession.session.id,
        cashier: `${user?.prenom || ''} ${user?.nom || ''}`.trim() || user?.email || '-',
        client: receiptClient ? formatClientName(receiptClient) : 'Client comptoir',
        items: receiptCart,
        subTotalTtc,
        remiseGlobale,
        totalRemiseGlobale,
        totalHt: totalHtApresGlobal,
        totalTva: tva,
        totalTtc,
        paymentMode,
        montantRecu: montantRecuNum,
        monnaieARendre,
      });
      clearCart();
      await loadCurrentSession();
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors de la validation.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || sessionLoading) return <LoadingSpinner />;

  return (
    <div className="flex flex-col h-screen w-screen bg-gray-100 overflow-hidden">
      
      {/* ================= TOP BRANDING & GLOBAL ACTIONS ================= */}
      <div className="h-14 bg-primary-800 text-white flex items-center justify-between px-4 flex-shrink-0 shadow-md z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center">
            <ShoppingCart size={18} className="text-white" />
          </div>
          <div>
            <h1 className="font-bold text-sm leading-tight">CAISSE COMPTOIR</h1>
            <p className="text-primary-200 text-xs">Menu Principal</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {caisseSession && (
            <div className="hidden xl:flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-sm">
              <span className="text-primary-100">Session #{caisseSession.session.id}</span>
              <span className="font-semibold">Cash: {formatMontant(caisseSession.totaux.cash_attendu)}</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={montantFermeture}
                onChange={(e) => setMontantFermeture(e.target.value)}
                className="h-7 w-24 rounded-md border border-white/20 bg-white/10 px-2 text-right text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/30"
              />
              <button
                type="button"
                onClick={closeSession}
                disabled={sessionBusy}
                className="rounded-md bg-danger-500 px-2 py-1 text-xs font-bold hover:bg-danger-600 disabled:opacity-50"
              >
                Fermer
              </button>
            </div>
          )}

          <button 
            onClick={() => setIsProductPanelOpen(prev => !prev)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors text-sm font-medium"
          >
            <Package size={16} />
            {isProductPanelOpen ? 'Masquer articles' : 'Articles'}
          </button>

          <button 
            onClick={openSessionHistory}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors text-sm font-medium"
          >
            <FileClock size={16} />
            Historique
          </button>
          
          <button 
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
            title="Plein écran"
          >
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>

          <div className="w-px h-6 bg-white/20 mx-1"></div>

          <button 
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-danger-500 hover:bg-danger-600 transition-colors text-sm font-medium shadow-sm"
          >
            <X size={16} />
            Fermer Caisse
          </button>
        </div>
      </div>

      {!caisseSession ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-gray-200 shadow-sm p-6">
            <div className="w-14 h-14 rounded-2xl bg-primary-50 text-primary-700 flex items-center justify-center mb-4">
              <Calculator size={28} />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Ouvrir la session caisse</h2>
            <p className="text-sm text-gray-500 mt-1">La caisse démarre avec un fonds fixe. Vous pouvez le modifier seulement si nécessaire.</p>

            <div className="mt-6">
              <div className="flex items-center justify-between gap-3">
                <label className="label mb-0">Montant de session</label>
                <button
                  type="button"
                  onClick={() => setEditMontantOuverture((value) => !value)}
                  className="btn-secondary h-9 px-3 text-sm"
                  disabled={sessionBusy}
                >
                  {editMontantOuverture ? 'Verrouiller' : 'Modifier'}
                </button>
              </div>

              <div className="mt-2 flex items-center gap-3">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={montantOuverture}
                  onChange={(e) => setMontantOuverture(e.target.value)}
                  readOnly={!editMontantOuverture}
                  className={cn(
                    "input h-12 text-right text-xl font-semibold tabular-nums",
                    !editMontantOuverture && "bg-gray-50 text-gray-600 cursor-default"
                  )}
                />
                <span className="text-sm font-semibold text-gray-500">DH</span>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                Montant fixe par défaut. Cliquez sur Modifier pour changer ce montant avant l'ouverture.
              </p>
            </div>

            <button
              type="button"
              onClick={openSession}
              disabled={sessionBusy}
              className="btn btn-primary w-full mt-5 h-12 text-base"
            >
              {sessionBusy ? <LoadingSpinner size={20} className="border-t-white" /> : 'Ouvrir la caisse'}
            </button>
          </div>
        </div>
      ) : (
      <>
      {/* ================= MAIN CONTENT AREA ================= */}
      <div className="flex flex-col lg:flex-row flex-1 min-h-0">
        {/* ================= LEFT PANEL: POS TICKET & CONTROLS ================= */}
        <div className={cn(
          "w-full flex flex-col gap-2 p-2 h-full min-h-0 transition-all",
          isProductPanelOpen ? "lg:w-[60%] lg:pr-1.5" : "lg:w-full"
        )}>
        
        {/* Header Infos */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex-shrink-0">
          <div className="bg-primary-50 px-4 py-2 border-b border-primary-100 flex justify-between items-center hide-on-print">
            <div className="text-primary-800 font-semibold text-sm">Ticket en cours</div>
            <div className="text-primary-700 text-sm font-medium">
              {currentTime.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })} - {currentTime.toLocaleTimeString('fr-FR')}
            </div>
          </div>
          
          <div className="p-3 grid grid-cols-1 xl:grid-cols-[1fr_1fr_1fr] gap-3 items-stretch">
            {/* Infos Vente */}
            <div className="rounded-xl border border-gray-100 bg-gray-50/60 px-3 py-2 flex flex-col justify-center gap-2 min-w-0">
              <div className="flex items-center gap-2 w-full">
                <User size={16} className="text-gray-400" />
                <select 
                  className="input bg-gray-50 h-9 flex-1 text-sm py-1 px-2 border-gray-300"
                  value={selectedClient} 
                  onChange={(e) => setSelectedClient(e.target.value)}
                >
                  <option value="">Client: Comptoir (Anonyme)</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{formatClientName(c)}</option>)}
                </select>
              </div>
              <div className="text-sm text-gray-600 flex items-center gap-3 whitespace-nowrap pl-6">
                <span>Vendeur : <span className="font-semibold text-gray-800">{user?.prenom} {user?.nom}</span></span>
                {heldTickets.length > 0 && (
                  <span className="text-accent-600 font-medium animate-pulse">{heldTickets.length} ticket(s) en attente</span>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-accent-50 border border-accent-100 px-4 py-3 text-center shadow-inner flex flex-col justify-center">
                <div className="text-accent-700 font-bold text-[11px] uppercase tracking-wider">A Payer TTC</div>
                <div className="text-2xl font-extrabold text-accent-700 tabular-nums leading-tight whitespace-nowrap">
                  {formatMontant(totalTtc)}
                </div>
            </div>
            <div className="rounded-xl bg-danger-50 border border-danger-100 px-4 py-3 text-center shadow-inner flex flex-col justify-center">
                <div className="text-danger-700 font-bold text-[11px] uppercase tracking-wider">Reste</div>
                <div className="text-2xl font-extrabold text-danger-700 tabular-nums leading-tight whitespace-nowrap">
                  {formatMontant(manqueAPayer)}
                </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-3 flex-shrink-0">
          <div className="grid grid-cols-1 xl:grid-cols-[2fr_1fr] gap-3 items-stretch">
            <div className="flex flex-col">
              <div className="grid grid-cols-2 gap-2.5 flex-1">
                {[
                  ['ESPECES', 'Espèces'],
                  ['CB', 'Carte'],
                  ['CHEQUE', 'Chèque'],
                  ['VIREMENT', 'Virement'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setPaymentMode(value);
                      if (value !== 'ESPECES') setMontantRecu('');
                    }}
                    className={cn(
                      'min-h-14 rounded-xl border text-base font-bold transition-all active:scale-[0.98]',
                      paymentMode === value
                        ? 'bg-primary-700 text-white border-primary-700 shadow-sm'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100 hover:border-gray-300'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 w-full flex items-center">
              <div className="grid w-full grid-cols-1 lg:grid-cols-[1fr_220px] gap-3 items-end">
                <div className="space-y-1.5">
                  <label className="label mb-0">Montant reçu</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={montantRecu}
                    onChange={(e) => setMontantRecu(e.target.value)}
                    disabled={paymentMode !== 'ESPECES'}
                    placeholder={paymentMode === 'ESPECES' ? '0.00' : 'Non requis'}
                    className="input h-12 w-full text-right text-xl font-semibold tabular-nums bg-white disabled:bg-gray-100 disabled:text-gray-400"
                  />
                </div>

                <div className="rounded-lg bg-white border border-success-100 px-3 py-2 text-right text-success-700">
                  <p className="text-[11px] font-bold uppercase tracking-wider">Monnaie à rendre</p>
                  <p className="text-xl font-extrabold tabular-nums leading-tight whitespace-nowrap">
                    {formatMontant(monnaieARendre)}
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Scan Barcode Manual Input (Optional fallback) */}
        <div className="flex gap-2">
            <div className="relative flex-1">
              <ScanLine size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input 
                ref={barcodeInputRef}
                type="text" 
                placeholder="Scanner ou taper le code barre + Entrée..." 
                className="input pl-10 w-full"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleBarcodeScan(e.target.value);
                    e.target.value = '';
                  }
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => setIsProductPanelOpen(true)}
              className="px-4 rounded-lg bg-primary-600 text-white text-sm font-bold hover:bg-primary-700 transition-colors shadow-sm flex items-center gap-2"
            >
              <Search size={16} />
              Recherche
            </button>
        </div>

        {/* Ticket Lignes (Table View like real POS) */}
        <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col min-h-0 overflow-hidden">
          <div className="overflow-x-auto flex-1 custom-scrollbar bg-white">
            <table className="w-full text-left border-collapse select-none">
              <thead className="sticky top-0 bg-gray-50 text-gray-600 text-xs uppercase font-semibold">
                <tr>
                  <th className="py-2 px-3 border-b border-gray-200 rounded-tl-xl w-16">Réf</th>
                  <th className="py-2 px-3 border-b border-gray-200">Article</th>
                  <th className="py-2 px-3 border-b border-gray-200 w-16 text-center">Qté</th>
                  <th className="py-2 px-3 border-b border-gray-200 w-28 text-right">P.U. TTC</th>
                  <th className="py-2 px-3 border-b border-gray-200 w-16 text-center">% Rem</th>
                  <th className="py-2 px-3 border-b border-gray-200 w-28 text-right rounded-tr-xl">Total TTC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {cart.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="h-48 text-center text-gray-400">
                      <div className="flex flex-col items-center justify-center">
                        <ScanLine size={32} className="mb-2 opacity-50" />
                        Scannez un article pour commencer
                      </div>
                    </td>
                  </tr>
                ) : (
                  cart.map((item) => {
                    const isSelected = selectedLineId === item.id;
                    const totalLineTtc = item.quantite * item.prix_unitaire_ttc * (1 - item.remise / 100);
                    return (
                      <tr 
                        key={item.id} 
                        onClick={() => setSelectedLineId(item.id)}
                        className={cn(
                          "cursor-pointer transition-colors group",
                          isSelected ? "bg-accent-50/80 border-l-4 border-accent-500" : "hover:bg-gray-50 border-l-4 border-transparent"
                        )}
                      >
                        <td className="py-2.5 px-3 text-xs font-medium text-gray-500 whitespace-nowrap">{item.reference || '-'}</td>
                        <td className="py-2.5 px-3 font-medium text-gray-800">{item.nom}</td>
                        <td className={cn("py-2.5 px-3 text-center font-bold tabular-nums", isSelected ? "text-accent-700" : "text-gray-700")}>{item.quantite}</td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-sm whitespace-nowrap">{formatMontant(item.prix_unitaire_ttc)}</td>
                        <td className="py-2.5 px-3 text-center text-sm text-gray-500 tabular-nums">{item.remise > 0 ? item.remise + '%' : '-'}</td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums text-gray-800 whitespace-nowrap">{formatMontant(totalLineTtc)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Numpad & Actions Bottom Section */}
        <div className="h-52 flex-shrink-0 flex gap-2.5">
          
          {/* Action Buttons */}
          <div className="flex-1 grid grid-cols-2 lg:grid-cols-3 grid-rows-2 gap-2.5">
            <button onClick={clearCart} className="w-full h-full bg-white border border-gray-200 rounded-xl flex flex-col items-center justify-center gap-2 hover:shadow-md transition-all shadow-sm text-[#D13939] active:scale-[0.98]">
              <XCircle size={28} strokeWidth={1.5} />
              <span className="text-[13px] font-bold tracking-wide">Annuler Ticket</span>
            </button>
            <button onClick={() => selectedLineId && removeCartItem(selectedLineId)} disabled={!selectedLineId} className="w-full h-full bg-white border border-gray-200 rounded-xl flex flex-col items-center justify-center gap-2 hover:shadow-md disabled:opacity-50 transition-all shadow-sm text-[#E2AD7F] active:scale-[0.98]">
              <Trash2 size={28} strokeWidth={1.5} />
              <span className="text-[13px] font-bold tracking-wide">Effacer Ligne</span>
            </button>
            <button onClick={holdTicket} className="w-full h-full bg-white border border-gray-200 rounded-xl flex flex-col items-center justify-center gap-2 hover:shadow-md transition-all shadow-sm text-[#1C3A5E] active:scale-[0.98]">
              <PauseCircle size={28} strokeWidth={1.5} />
              <span className="text-[13px] font-bold tracking-wide">Mettre en attente</span>
            </button>
            <button onClick={recallTicket} className="w-full h-full bg-white border border-gray-200 rounded-xl flex flex-col items-center justify-center gap-2 hover:shadow-md transition-all shadow-sm text-[#1C3A5E] relative active:scale-[0.98]">
              <PlayCircle size={28} strokeWidth={1.5} />
              <span className="text-[13px] font-bold tracking-wide">Rappeler Ticket</span>
              {heldTickets.length > 0 && <span className="absolute top-2 right-2 w-5 h-5 bg-[#8DA8EB] text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-sm">{heldTickets.length}</span>}
            </button>
            <button onClick={() => toast.success('Signal d\'ouverture envoyé au tiroir', { icon: '💰' })} className="w-full h-full bg-white border border-gray-200 rounded-xl flex flex-col items-center justify-center gap-2 hover:shadow-md transition-all shadow-sm text-[#1C3A5E] active:scale-[0.98]">
              <Calculator size={28} strokeWidth={1.5} />
              <span className="text-[13px] font-bold tracking-wide">Tiroir Caisse</span>
            </button>
            <button onClick={handleValidate} disabled={cart.length === 0 || saving} className="w-full h-full bg-[#8DA8EB] hover:bg-[#7D98DB] text-white disabled:opacity-50 rounded-xl shadow-sm flex items-center justify-center text-xl font-bold uppercase transition-all shadow-md active:scale-[0.98]">
              {saving ? <LoadingSpinner size={32} className="border-t-white" /> : 'FINALISER'}
            </button>
          </div>

          {/* NUMPAD */}
          <div className="w-[280px] bg-gray-800 p-2.5 rounded-xl shadow-lg flex flex-col">
            <div className="h-9 bg-gray-900 rounded border border-gray-700 mb-2.5 px-3 flex items-center justify-between shadow-inner">
              <span className="text-gray-400 text-xs font-semibold uppercase">{selectedLineId ? 'Saisie' : 'Attente...'}</span>
              <span className="text-accent-400 font-semibold tabular-nums text-lg">{numpadBuffer || '_'}</span>
            </div>
            
            <div className="flex-1 grid grid-cols-4 gap-1.5">
              {/* Numbers + Actions Grid */}
              {['7','8','9','Qté', '4','5','6','P.U.', '1','2','3','Rem%', '0','.','C','Eff'].map((btn, i) => {
                const isAction = ['Qté','P.U.','Rem%'].includes(btn);
                const isClear = ['C','Eff'].includes(btn);
                return (
                  <button
                    key={i}
                    onClick={() => {
                      if (btn === 'C') handleNumpadClear();
                      else if (btn === 'Eff') handleNumpadBackspace();
                      else if (btn === 'Qté') applyNumpadToLine('quantite');
                      else if (btn === 'P.U.') applyNumpadToLine('prix_unitaire_ttc');
                      else if (btn === 'Rem%') applyNumpadToLine('remise');
                      else handleNumpadDigit(btn);
                    }}
                    className={cn(
                      "rounded-lg font-bold text-base flex items-center justify-center transition-all active:scale-95 shadow-sm",
                      isAction ? "bg-accent-600 text-white hover:bg-accent-500" :
                      isClear ? "bg-danger-600 text-white hover:bg-danger-500" :
                      "bg-gray-700 text-white hover:bg-gray-600"
                    )}
                  >
                    {btn}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

      </div>

      {/* ================= RIGHT PANEL: CATEGORIES & PRODUCTS ================= */}
      {isProductPanelOpen && (
      <div className="w-full lg:w-[40%] flex flex-col gap-3 p-3 lg:pl-1.5 h-full min-h-0 bg-white border-l border-gray-200">
        
        {/* Categories / Familles (Mocked from types for now) */}
        <div className="flex-shrink-0 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">Recherche & Filtres</div>
            <button
              type="button"
              onClick={() => setIsProductPanelOpen(false)}
              className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-bold text-gray-600 hover:bg-gray-100"
            >
              Masquer
            </button>
          </div>
          
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              type="text" 
              placeholder="Chercher un article (Nom)..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 input w-full bg-gray-50 border-gray-200"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button 
              onClick={() => setSelectedType('ALL')} 
              className={cn("py-3 px-2 rounded-lg text-xs font-bold transition-colors shadow-sm text-center", selectedType === 'ALL' ? "bg-primary-600 text-white" : "bg-primary-50 text-primary-700 hover:bg-primary-100 border border-primary-100")}
            >
              TOUTES FAMILLES
            </button>
            <button 
              onClick={() => setSelectedType('PRODUIT')} 
              className={cn("py-3 px-2 rounded-lg text-xs font-bold transition-colors shadow-sm text-center", selectedType === 'PRODUIT' ? "bg-primary-600 text-white" : "bg-primary-50 text-primary-700 hover:bg-primary-100 border border-primary-100")}
            >
              PRODUITS (STOCK)
            </button>
            <button 
              onClick={() => setSelectedType('SERVICE')} 
              className={cn("py-3 px-2 rounded-lg text-xs font-bold transition-colors shadow-sm text-center", selectedType === 'SERVICE' ? "bg-primary-600 text-white" : "bg-primary-50 text-primary-700 hover:bg-primary-100 border border-primary-100")}
            >
              SERVICES & DIVERS
            </button>
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 mt-2 overflow-y-auto custom-scrollbar">
          {filteredProduits.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <Package size={48} className="mb-3 opacity-20" />
              <p>Aucun article trouvé.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pr-2 pb-2 content-start">
              {filteredProduits.map(produit => (
                <button
                  key={produit.id}
                  onClick={() => addToCart(produit)}
                  className="flex flex-col text-left border border-gray-200 rounded-xl p-3 hover:border-accent-400 hover:shadow-md transition-all bg-white group h-[120px]"
                >
                  <div className="line-clamp-2 text-sm font-bold text-gray-800 leading-tight mb-2 group-hover:text-accent-700 transition-colors">
                    {produit.nom}
                  </div>
                  <div className="mt-auto flex items-end justify-between w-full">
                    <span className="text-[10px] text-gray-400 font-medium bg-gray-50 px-1 py-0.5 rounded border border-gray-100 line-clamp-1 max-w-[60%]">
                      {produit.reference}
                    </span>
                    <span className="font-bold text-accent-600 whitespace-nowrap">
                      {formatMontant(getProductPriceTtc(produit))} TTC
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        </div>
      )}
      </div>
      </>
      )}

      {showSessionHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Sessions caisse d'aujourd'hui</h2>
                <p className="text-sm text-gray-500">Consultation des sessions travaillées aujourd'hui avec tickets et totaux.</p>
              </div>
              <button onClick={() => setShowSessionHistory(false)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>

            <div className="overflow-y-auto bg-gray-50 p-5">
              {sessionHistoryLoading ? (
                <div className="flex justify-center p-10"><LoadingSpinner /></div>
              ) : sessionHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
                  Aucune session caisse ouverte aujourd'hui.
                </div>
              ) : (
                <div className="space-y-4">
                  {sessionHistory.map((item) => {
                    const session = item.session || {};
                    const totaux = item.totaux || {};
                    const tickets = Array.isArray(item.tickets) ? item.tickets : [];
                    return (
                      <div key={session.id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                        <div className="flex flex-col gap-3 border-b border-gray-100 bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-bold text-gray-900">Session #{session.id}</h3>
                              <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', session.statut === 'OUVERTE' ? 'bg-success-100 text-success-700' : 'bg-gray-100 text-gray-700')}>
                                {session.statut}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-gray-500">
                              Ouverte: {formatDateTime(session.opened_at)} · Fermée: {formatDateTime(session.closed_at)}
                            </p>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-right text-xs md:grid-cols-5">
                            <SessionTotal label="Ouverture" value={session.montant_ouverture} />
                            <SessionTotal label="Ventes" value={totaux.total_ventes} />
                            <SessionTotal label="Cash attendu" value={totaux.cash_attendu} />
                            <SessionTotal label="Fermeture" value={session.montant_fermeture} />
                            <SessionTotal label="Ecart" value={session.ecart} danger={Number(session.ecart || 0) !== 0} />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 border-b border-gray-100 bg-gray-50 px-4 py-3 text-sm md:grid-cols-5">
                          <div><span className="text-gray-500">Tickets</span><p className="font-bold text-gray-900">{item.ticket_count || tickets.length}</p></div>
                          <div><span className="text-gray-500">Espèces</span><p className="font-bold text-gray-900">{formatMontant(totaux.especes)}</p></div>
                          <div><span className="text-gray-500">Carte</span><p className="font-bold text-gray-900">{formatMontant(totaux.cb)}</p></div>
                          <div><span className="text-gray-500">Chèque</span><p className="font-bold text-gray-900">{formatMontant(totaux.cheque)}</p></div>
                          <div><span className="text-gray-500">Virement</span><p className="font-bold text-gray-900">{formatMontant(totaux.virement)}</p></div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="min-w-full text-sm">
                            <thead className="bg-white text-left text-xs uppercase text-gray-500">
                              <tr>
                                <th className="px-4 py-3">Ticket</th>
                                <th className="px-4 py-3">Client</th>
                                <th className="px-4 py-3">Date</th>
                                <th className="px-4 py-3">Mode</th>
                                <th className="px-4 py-3 text-right">Payé</th>
                                <th className="px-4 py-3 text-right">Total TTC</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {tickets.length === 0 ? (
                                <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-500">Aucun ticket dans cette session.</td></tr>
                              ) : tickets.map((ticket) => (
                                <tr key={`${session.id}-${ticket.facture_id}-${ticket.mode}`} className="hover:bg-gray-50">
                                  <td className="px-4 py-3 font-semibold text-gray-900">{ticket.numero}</td>
                                  <td className="px-4 py-3 text-gray-600">{ticket.client_nom || '-'}</td>
                                  <td className="px-4 py-3 text-gray-600">{formatDateTime(ticket.date)}</td>
                                  <td className="px-4 py-3"><span className="rounded-full bg-primary-50 px-2 py-1 text-xs font-semibold text-primary-700">{ticket.mode}</span></td>
                                  <td className="px-4 py-3 text-right font-semibold text-gray-900">{formatMontant(ticket.montant)}</td>
                                  <td className="px-4 py-3 text-right font-semibold text-gray-900">{formatMontant(ticket.total_ttc)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {lastReceipt && (
        <div className="fixed inset-0 z-50 bg-gray-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-gray-900">Ticket de caisse</h2>
                <p className="text-xs text-gray-500">Paiement validé. Vous pouvez imprimer le reçu.</p>
              </div>
              <button onClick={() => setLastReceipt(null)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
                <X size={18} />
              </button>
            </div>

            <div className="overflow-y-auto p-4 bg-gray-50">
              <div className="receipt-print-area bg-white text-gray-900 mx-auto p-4 rounded-lg border border-gray-200 shadow-sm">
                <div className="text-center border-b border-dashed border-gray-400 pb-3 mb-3">
                  <div className="text-lg font-extrabold uppercase">OmniGest</div>
                  <div className="text-xs">Ticket de caisse</div>
                  <div className="text-[11px] mt-1 text-gray-600">22 Avenue Voltaire - 13000 Marseille</div>
                  <div className="text-[11px] text-gray-600">Tel: +212 6 00 00 00 00</div>
                </div>

                <div className="text-xs border-b border-dashed border-gray-400 pb-3 mb-3">
                  <div className="grid grid-cols-[1fr_34px_48px_82px] gap-2 border-b border-gray-200 pb-2 mb-2 text-[11px] font-bold uppercase">
                    <span>Article</span>
                    <span className="text-right">Qte</span>
                    <span className="text-right">Remise</span>
                    <span className="text-right">Total</span>
                  </div>

                  {lastReceipt.items.map((item) => {
                    const lineTotal = item.quantite * item.prix_unitaire_ttc * (1 - item.remise / 100);
                    return (
                      <div key={item.id} className="grid grid-cols-[1fr_34px_48px_82px] gap-2 py-2 border-b border-gray-100 last:border-b-0">
                        <div className="min-w-0">
                          <div className="font-semibold leading-tight break-words">{item.nom}</div>
                          <div className="text-[11px] text-gray-500 tabular-nums">{item.quantite} x {formatMontant(item.prix_unitaire_ttc)}</div>
                        </div>
                        <span className="text-right tabular-nums pt-1">{item.quantite}</span>
                        <span className="text-right tabular-nums pt-1">{item.remise > 0 ? `${item.remise}%` : '-'}</span>
                        <span className="text-right font-bold tabular-nums pt-1">{formatMontant(lineTotal)}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="text-xs space-y-1 tabular-nums">
                  <div className="flex justify-between"><span>Total HT</span><span>{formatMontant(lastReceipt.totalHt)}</span></div>
                  <div className="flex justify-between"><span>TVA</span><span>{formatMontant(lastReceipt.totalTva)}</span></div>
                  <div className="mt-4 flex justify-between rounded bg-gray-900 px-3 py-4 text-base font-extrabold text-white">
                    <span>Total TTC</span>
                    <span>{formatMontant(lastReceipt.totalTtc)}</span>
                  </div>
                </div>

                <div className="text-center text-xs mt-4 pt-3 border-t border-dashed border-gray-400">
                  <div className="font-bold">Merci pour votre visite</div>
                  <div className="mt-1 text-[11px] text-gray-500">Ticket à conserver</div>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-gray-200 flex gap-2 justify-end">
              <button onClick={() => setLastReceipt(null)} className="btn btn-secondary">Fermer</button>
              <button onClick={handlePrintReceipt} className="btn btn-primary">
                <Printer size={18} /> Imprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SessionTotal({ label, value, danger = false }) {
  return (
    <div className="rounded-lg bg-gray-50 px-3 py-2">
      <p className="text-gray-500">{label}</p>
      <p className={cn('font-bold', danger ? 'text-danger-600' : 'text-gray-900')}>
        {value === null || value === undefined ? '-' : formatMontant(value)}
      </p>
    </div>
  );
}
