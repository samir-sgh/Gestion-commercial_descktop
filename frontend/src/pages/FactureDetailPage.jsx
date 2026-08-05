import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Download, Send, AlertTriangle, FileText, User, Building2,
  Clock, CalendarDays, DollarSign, CheckCircle2, ChevronRight,
  Plus
} from 'lucide-react';
import facturesApi from '../api/factures';
import StatusBadge from '../components/shared/StatusBadge';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import ConfirmDialog from '../components/shared/ConfirmDialog';
import PaiementModal from '../components/factures/PaiementModal';
import PrintableDocumentHeader from '../components/print/PrintableDocumentHeader';
import PrintableDocumentFooter from '../components/print/PrintableDocumentFooter';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';
import { formatMontant } from '../utils/formatters';
import { formatClientName } from '../utils/clientName';
import useSettingsStore from '../store/settingsStore';
import { getPrintableDocConfig } from '../utils/printTemplates';

export default function FactureDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [facture, setFacture] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [dialogConfig, setDialogConfig] = useState(null);
  const [showPaiementModal, setShowPaiementModal] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const company = useSettingsStore((state) => state.general);
  const printConfig = getPrintableDocConfig(company, 'facture');

  const fetchFacture = async () => {
    try {
      const res = await facturesApi.getById(id);
      setFacture(res.data);
    } catch (error) {
      toast.error('Facture introuvable');
      navigate('/factures');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFacture();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleUpdateStatut = async (nouveauStatut) => {
    setActionLoading(true);
    try {
      await facturesApi.updateStatut(id, nouveauStatut);
      toast.success(`Statut mis à jour`);
      fetchFacture(); // Rafraîchir
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors de la mise à jour');
    } finally {
      setActionLoading(false);
      setDialogConfig(null);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      window.print();
    } catch (error) {
      toast.error('Erreur lors de la génération du PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!facture) return null;

  const formatDate = (dateStr) => dateStr ? new Intl.DateTimeFormat('fr-FR').format(new Date(dateStr)) : '—';
  const isEnRetard = parseFloat(facture.solde_restant) > 0 && new Date() > new Date(facture.date_echeance);
  const clientName = formatClientName(facture.client);
  const montantPaye = parseFloat(facture.montant_paye || 0);
  const resteAPayer = parseFloat(facture.solde_restant || 0);
  const paymentDelayDays = facture.date_emission && facture.date_echeance
    ? Math.max(0, Math.round((new Date(facture.date_echeance) - new Date(facture.date_emission)) / 86400000))
    : null;

  return (
    <>
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="btn-ghost p-2 rounded-lg hide-on-print"><ArrowLeft size={20} /></button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">Facture {facture.numero}</h1>
              <StatusBadge status={facture.statut} />
              {isEnRetard && <span className="badge bg-danger-50 text-danger-700 flex gap-1 items-center"><AlertTriangle size={12}/> En retard</span>}
            </div>
            {facture.devis_source && (
              <p className="text-gray-500 text-sm mt-0.5">
                Issue du <Link to={`/devis/${facture.devis_source.id}`} className="hover:text-accent-600 font-medium">Devis {facture.devis_source.numero}</Link>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap hide-on-print">
          <button 
              onClick={handleDownloadPdf} 
              disabled={downloadingPdf}
              className="btn-secondary flex items-center gap-2"
          >
            <Download size={16} /> {downloadingPdf ? 'Génération...' : 'PDF'}
          </button>
          
          {facture.statut === 'BROUILLON' && (
            <button 
              onClick={() => setDialogConfig({ action: () => handleUpdateStatut('ENVOYEE'), title: 'Marquer comme envoyée ?', msg: 'Avez-vous bien transmis cette facture au client ?' })} 
              className="btn-primary"
            >
              <Send size={16} /> Marquer Envoyée
            </button>
          )}

          {facture.statut !== 'BROUILLON' && facture.statut !== 'ANNULEE' && facture.statut !== 'PAYEE' && (
             <button onClick={() => setShowPaiementModal(true)} className="btn-primary bg-success-600 hover:bg-success-700">
               <DollarSign size={16} /> Saisir Paiement
             </button>
          )}

          {facture.statut !== 'ANNULEE' && facture.statut !== 'PAYEE' && parseFloat(facture.montant_paye) === 0 && (
             <button onClick={() => setDialogConfig({ action: () => handleUpdateStatut('ANNULEE'), title: 'Annuler la facture ?', msg: 'Cette action est irréversible.' })} className="btn-ghost text-danger-600 hover:bg-danger-50">
                Annuler
             </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Colonne Principale */}
        <div className="md:col-span-2 space-y-6">
          <div className="card overflow-hidden">
             <div className="p-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2"><FileText size={18} /> Lignes facturées</h2>
             </div>
             <div className="p-0 overflow-x-auto">
               <table className="w-full text-left text-sm">
                 <thead className="bg-gray-50/50">
                    <tr className="text-gray-500 uppercase tracking-wider text-xs border-b border-gray-100">
                      <th className="px-4 py-3 font-semibold">Description</th>
                      <th className="px-4 py-3 font-semibold text-right">Qté</th>
                      <th className="px-4 py-3 font-semibold text-right">Prix U. HT</th>
                      <th className="px-4 py-3 font-semibold text-right">Remise</th>
                      <th className="px-4 py-3 font-semibold text-right">Total HT</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-gray-100">
                    {facture.lignes?.map((ligne) => (
                      <tr key={ligne.id}>
                        <td className="px-4 py-3 font-medium text-gray-900">{ligne.description}</td>
                        <td className="px-4 py-3 text-right text-gray-600">{ligne.quantite}</td>
                        <td className="px-4 py-3 text-right text-gray-600">{formatMontant(ligne.prix_unitaire_ht)}</td>
                        <td className="px-4 py-3 text-right text-gray-600">{parseFloat(ligne.remise) > 0 ? `${parseFloat(ligne.remise)}%` : '-'}</td>
                        <td className="px-4 py-3 text-right font-medium text-gray-900">{formatMontant(ligne.total_ht)}</td>
                      </tr>
                    ))}
                 </tbody>
               </table>
             </div>
             
             <div className="bg-gray-50 border-t border-gray-100 p-6 flex flex-col md:flex-row justify-end space-y-2">
                 <div className="w-64 space-y-2">
                   <div className="flex justify-between text-sm text-gray-600">
                     <span>Total HT</span>
                     <span>{formatMontant(facture.total_ht)}</span>
                   </div>
                   <div className="flex justify-between text-sm text-gray-600">
                     <span>Total TVA</span>
                     <span>{formatMontant(facture.total_tva)}</span>
                   </div>
                   <div className="flex justify-between text-lg font-bold text-gray-900 pt-2 border-t border-gray-200">
                     <span>Total TTC</span>
                     <span>{formatMontant(facture.total_ttc)}</span>
                   </div>
                   
                   <div className="flex justify-between text-sm font-medium text-success-600 pt-2">
                     <span>Montant Payé</span>
                      <span>-{formatMontant(montantPaye)}</span>
                    </div>
                    <div className={cn("flex justify-between text-lg font-bold pt-2 border-t border-gray-200", resteAPayer > 0 ? "text-danger-600" : "text-success-600")}>
                      <span>Reste à Payer</span>
                      <span>{formatMontant(resteAPayer)}</span>
                    </div>
                 </div>
             </div>
          </div>

          {/* Section Historique Paiements */}
          <div className="card">
             <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                 <h2 className="font-semibold text-gray-900">Historique des paiements</h2>
                 {facture.statut !== 'BROUILLON' && facture.statut !== 'ANNULEE' && facture.statut !== 'PAYEE' && (
                    <button onClick={() => setShowPaiementModal(true)} className="btn-ghost btn-sm text-accent-600 hover:bg-accent-50"><Plus size={14}/> Saisir</button>
                 )}
             </div>
             {(!facture.paiements || facture.paiements.length === 0) ? (
                 <div className="p-8 text-center text-gray-500">
                     Aucun paiement enregistré pour cette facture.
                 </div>
             ) : (
                <div className="divide-y divide-gray-100">
                    {facture.paiements.map(p => (
                        <div key={p.id} className="p-4 flex items-center justify-between hover:bg-gray-50">
                            <div className="flex items-center gap-4">
                               <div className="w-10 h-10 rounded-full bg-success-50 text-success-600 flex items-center justify-center">
                                  <DollarSign size={20} />
                               </div>
                               <div>
                                  <p className="font-medium text-gray-900">{formatMontant(p.montant)} payés</p>
                                  <p className="text-sm text-gray-500">{formatDate(p.date)} par {p.mode} {p.reference ? `(Ref: ${p.reference})` : ''}</p>
                               </div>
                            </div>
                        </div>
                    ))}
                </div>
             )}
          </div>
        </div>

        {/* Colonne Droite */}
        <div className="space-y-6">
           {/* Client */}
          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 mb-2 border-b border-gray-100 pb-2">Client facturé</h3>
            <Link to={`/clients/${facture.client?.id}`} className="group block p-3 bg-gray-50 rounded-lg hover:bg-accent-50 transition-colors border border-gray-100 group-hover:border-accent-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-gray-400 border border-gray-200">
                  {facture.client?.type === 'ENTREPRISE' ? <Building2 size={20} /> : <User size={20} />}
                </div>
                <div>
                  <p className="font-semibold text-gray-900 group-hover:text-accent-700">{clientName}</p>
                </div>
              </div>
            </Link>
          </div>

          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 mb-2 border-b border-gray-100 pb-2">Informations</h3>
            <div className="flex flex-col gap-3 text-sm">
                <div className="flex justify-between border-b mx-[-20px] px-5 py-2">
                    <div className="flex items-center gap-2 text-gray-500"><CalendarDays size={16}/>Création</div>
                    <span className="font-medium">{formatDate(facture.date_emission)}</span>
                </div>
                <div className="flex justify-between border-b mx-[-20px] px-5 py-2">
                    <div className="flex items-center gap-2 text-gray-500"><Clock size={16}/>Échéance</div>
                    <span className={cn("font-medium", isEnRetard ? "text-danger-600" : "")}>{formatDate(facture.date_echeance)}</span>
                </div>
            </div>
          </div>
          
        </div>
      </div>

      {dialogConfig && (
        <ConfirmDialog
          open={!!dialogConfig}
          onClose={() => setDialogConfig(null)}
          onConfirm={dialogConfig.action}
          title={dialogConfig.title}
          message={dialogConfig.msg}
          confirmLabel={actionLoading ? "Traitement..." : "Confirmer"}
        />
      )}

      {showPaiementModal && (
          <PaiementModal 
              facture={facture}
              onClose={() => setShowPaiementModal(false)}
              onSuccess={() => {
                  setShowPaiementModal(false);
                  fetchFacture(); // Refresh facture after payment
              }}
          />
      )}

      <div className="document-print-area print-only">
        <div className="invoice-print-sheet">
          <PrintableDocumentHeader company={company} title="FACTURE" layout={printConfig.layout} logoPosition={printConfig.logoPosition} blocks={printConfig.blocks} />

          {(printConfig.blocks.client !== false || printConfig.blocks.meta !== false) && (
            <section className="invoice-print-meta-row">
              {printConfig.blocks.client !== false && (
                <div className="invoice-print-client">
                  <p className="font-bold">Client :</p>
                  <p className="font-bold">{clientName}</p>
                  {facture.client?.adresse && <p>{facture.client.adresse}</p>}
                  {[facture.client?.code_postal, facture.client?.ville].filter(Boolean).length > 0 && (
                    <p>{[facture.client?.code_postal, facture.client?.ville].filter(Boolean).join(' ')}</p>
                  )}
                  {facture.client?.ice && <p>ICE : {facture.client.ice}</p>}
                </div>
              )}

              {printConfig.blocks.meta !== false && (
                <div className="invoice-print-meta">
                  <div><span>Date :</span><strong>{formatDate(facture.date_emission)}</strong></div>
                  <div><span>Numéro de facture :</span><strong>{facture.numero}</strong></div>
                  <div><span>Échéance :</span><strong>{formatDate(facture.date_echeance)}</strong></div>
                  <div><span>Paiement :</span><strong>{paymentDelayDays !== null ? `${paymentDelayDays} jours` : '—'}</strong></div>
                  {printConfig.blocks.reference !== false && <div><span>Référence :</span><strong>{facture.id}</strong></div>}
                </div>
              )}
            </section>
          )}

          {printConfig.blocks.notes !== false && (
            <section className="invoice-print-notes">
              <p className="font-bold">Informations additionnelles :</p>
              <p>{facture.notes_client || 'Service Après Vente : Garantie 1 an.'}</p>
            </section>
          )}

          {printConfig.blocks.table !== false && (
            <table className="invoice-print-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Quantité</th>
                  <th>Unité</th>
                  <th>Prix unitaire HT</th>
                  <th>% TVA</th>
                  <th>Total TVA</th>
                  <th>Total TTC</th>
                </tr>
              </thead>
              <tbody>
                {facture.lignes?.map((ligne) => {
                  const lineHt = Number(ligne.total_ht || 0);
                  const lineTva = Number(ligne.total_tva || lineHt * (Number(ligne.tva || 0) / 100));
                  const lineTtc = Number(ligne.total_ttc || lineHt + lineTva);

                  return (
                    <tr key={ligne.id}>
                      <td>{ligne.description}</td>
                      <td>{ligne.quantite}</td>
                      <td>{ligne.produit?.unite_abreviation || ligne.unite_abreviation || 'pcs'}</td>
                      <td>{formatMontant(ligne.prix_unitaire_ht)}</td>
                      <td>{Number(ligne.tva || 0)} %</td>
                      <td>{formatMontant(lineTva)}</td>
                      <td>{formatMontant(lineTtc)}</td>
                    </tr>
                  );
                })}
                {Array.from({ length: Math.max(0, 8 - (facture.lignes?.length || 0)) }).map((_, index) => (
                  <tr key={`empty-${index}`} className="invoice-empty-row">
                    <td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {printConfig.blocks.totals !== false && (
            <section className="invoice-print-totals">
              <div><span>Total HT</span><strong>{formatMontant(facture.total_ht)}</strong></div>
              <div><span>Total TVA</span><strong>{formatMontant(facture.total_tva)}</strong></div>
              <div className="invoice-print-grand-total"><span>Total TTC</span><strong>{formatMontant(facture.total_ttc)}</strong></div>
              {montantPaye > 0 && <div><span>Montant payé</span><strong>-{formatMontant(montantPaye)}</strong></div>}
              {resteAPayer > 0 && <div><span>Reste à payer</span><strong>{formatMontant(resteAPayer)}</strong></div>}
            </section>
          )}

          <PrintableDocumentFooter company={company} roleLabel="Coordonnées" contactLabel="Service commercial" contactValue={company?.telephone} blocks={printConfig.blocks} layout={printConfig.layout} />
        </div>
      </div>
    </div>
    </>
  );
}
