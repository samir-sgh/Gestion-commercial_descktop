import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Download, Send, CheckCircle, XCircle,
  FileText, Building2, User, Clock, Loader2, ArrowRight,
  PackageCheck, RotateCcw
} from 'lucide-react';
import bonsCommandeApi from '../api/bonsCommande';
import StatusBadge from '../components/shared/StatusBadge';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import ConfirmDialog from '../components/shared/ConfirmDialog';
import PrintableDocumentHeader from '../components/print/PrintableDocumentHeader';
import PrintableDocumentFooter from '../components/print/PrintableDocumentFooter';
import toast from 'react-hot-toast';
import { formatMontant } from '../utils/formatters';
import useSettingsStore from '../store/settingsStore';
import { getPrintableDocConfig } from '../utils/printTemplates';

export default function BonCommandeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [bc, setBc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [dialogConfig, setDialogConfig] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [loadError, setLoadError] = useState('');
  const company = useSettingsStore((state) => state.general);
  const printConfig = getPrintableDocConfig(company, 'bc');

  const fetchBc = async () => {
    try {
      const { data: res } = await bonsCommandeApi.getById(id);
      setBc(res);
    } catch (error) {
      setLoadError(error?.message || 'Commande introuvable');
      toast.error('Commande introuvable');
      navigate('/bons-commande');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBc();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleUpdateStatut = async (nouveauStatut) => {
    setActionLoading(true);
    try {
      await bonsCommandeApi.updateStatut(id, nouveauStatut);
      toast.success(`Statut mis à jour`);
      fetchBc(); 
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
  if (loadError && !bc) {
    return (
      <div className="max-w-3xl mx-auto card p-6 text-center">
        <h1 className="text-xl font-semibold text-gray-900">Impossible d&apos;ouvrir la commande</h1>
        <p className="mt-2 text-sm text-gray-500">{loadError}</p>
        <button onClick={() => navigate('/bons-commande')} className="btn-primary mt-4 bg-indigo-600 hover:bg-indigo-700">
          Retour à la liste
        </button>
      </div>
    );
  }
  if (!bc) return null;

  const formatDate = (dateStr) => dateStr ? new Intl.DateTimeFormat('fr-FR').format(new Date(dateStr)) : '—';
  const fournisseurName = bc.fournisseur?.nom || `Fournisseur #${bc.fournisseur_id}`;
  const workflowSteps = [
    { key: 'BROUILLON', label: 'Brouillon' },
    { key: 'A_VALIDER', label: 'À valider' },
    { key: 'VALIDE', label: 'Validé' },
    { key: 'ENVOYE', label: 'Envoyé' },
    { key: 'RECU', label: 'Reçu' },
  ];
  const currentStepIndex = workflowSteps.findIndex((step) => step.key === bc.statut);

  return (
    <>
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/bons-commande')} className="btn-ghost p-2 rounded-lg text-indigo-600"><ArrowLeft size={20} /></button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">Commande {bc.numero}</h1>
              <StatusBadge status={bc.statut} />
            </div>
            <p className="text-gray-500 text-sm mt-0.5">Émise le {formatDate(bc.created_at)}</p>
          </div>
        </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button 
                onClick={handleDownloadPdf} 
                disabled={downloadingPdf}
                className="btn-secondary flex items-center gap-2"
            >
              <Download size={16} /> {downloadingPdf ? 'Génération...' : 'PDF'}
            </button>
          
          {bc.statut === 'BROUILLON' && (
            <button
              onClick={() => setDialogConfig({ action: () => handleUpdateStatut('A_VALIDER'), title: 'Soumettre à validation', msg: 'Envoyer ce bon de commande au circuit de validation ?' })}
              className="btn-primary bg-indigo-600 hover:bg-indigo-700 border-indigo-200"
            >
              <Send size={16} /> Soumettre
            </button>
          )}

          {bc.statut === 'A_VALIDER' && (
            <button
              onClick={() => setDialogConfig({ action: () => handleUpdateStatut('VALIDE'), title: 'Valider la commande', msg: 'Confirmez-vous la validation de cette commande fournisseur ?' })}
              className="btn-primary bg-success-600 hover:bg-success-700"
            >
              <CheckCircle size={16} /> Valider
            </button>
          )}

          {bc.statut === 'A_VALIDER' && (
            <button
              onClick={() => setDialogConfig({ action: () => handleUpdateStatut('BROUILLON'), title: 'Retour brouillon', msg: 'Remettre cette commande en brouillon pour correction ?' })}
              className="btn-secondary"
            >
              <RotateCcw size={16} /> Retour brouillon
            </button>
          )}

          {bc.statut === 'VALIDE' && (
            <button 
              onClick={() => setDialogConfig({ action: () => handleUpdateStatut('ENVOYE'), title: 'Transmission au fournisseur', msg: 'Confirmez-vous l\'envoi de cette commande au fournisseur ?' })}
              className="btn-primary bg-indigo-600 hover:bg-indigo-700 border-indigo-200"
            >
              <Send size={16} /> Marquer envoyée
            </button>
          )}

          {(bc.statut === 'ENVOYE' || bc.statut === 'PARTIELLEMENT_RECU') && (
            <button 
              onClick={() => navigate(`/receptions/new?bc=${bc.id}`)} 
              className="btn-primary bg-success-600 hover:bg-success-700"
            >
              <PackageCheck size={16} /> Saisir Réception
            </button>
          )}
          
          {['BROUILLON', 'A_VALIDER', 'VALIDE', 'ENVOYE'].includes(bc.statut) && (
            <button 
              onClick={() => setDialogConfig({ action: () => handleUpdateStatut('ANNULE'), title: 'Annuler', msg: 'Voulez-vous vraiment annuler cette commande d\'achat ?' })} 
              className="btn-secondary text-danger-600 hover:bg-danger-50 border-danger-200"
            >
              <XCircle size={16} /> Annuler
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="card p-4">
            <h2 className="mb-3 font-semibold text-gray-900">Workflow validation</h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              {workflowSteps.map((step, index) => {
                const active = step.key === bc.statut;
                const done = currentStepIndex >= 0 && index < currentStepIndex;
                return (
                  <div key={step.key} className={`rounded-xl border p-3 text-sm ${active ? 'border-indigo-300 bg-indigo-50 text-indigo-800' : done ? 'border-success-200 bg-success-50 text-success-700' : 'border-gray-200 bg-gray-50 text-gray-500'}`}>
                    <p className="font-semibold">{index + 1}. {step.label}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card overflow-hidden border-indigo-100">
            <div className="p-4 border-b border-indigo-50 bg-indigo-50/30">
              <h2 className="font-semibold text-indigo-900 flex items-center gap-2"><FileText size={18} /> Lignes de Commande</h2>
            </div>
            <div className="p-0 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50/50">
                  <tr className="text-gray-500 uppercase tracking-wider text-xs border-b border-gray-100">
                    <th className="px-4 py-3 font-semibold">Article</th>
                    <th className="px-4 py-3 font-semibold text-right">Qté Dmd</th>
                    <th className="px-4 py-3 font-semibold text-right text-success-600">Qté Reçue</th>
                    <th className="px-4 py-3 font-semibold text-right">Coût U. HT</th>
                    <th className="px-4 py-3 font-semibold text-right">Total HT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {bc.lignes?.map((ligne) => (
                    <tr key={ligne.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">
                          {ligne.produit_reference ? `${ligne.produit_reference} - ` : ''}
                          {ligne.produit_nom || ligne.description}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-gray-800">{ligne.quantite}</td>
                      <td className="px-4 py-3 text-right font-semibold text-success-600">{ligne.quantite_recue}</td>
                      <td className="px-4 py-3 text-right text-gray-600">{formatMontant(ligne.prix_unitaire_ht)}</td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900">{formatMontant(ligne.total_ht)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-gray-50 border-t border-gray-100 p-6 flex flex-col md:flex-row justify-between">
               <div className="text-gray-500 text-sm max-w-sm mb-4 md:mb-0">
                  <p className="font-medium text-gray-700">Notes internes / Fournisseur :</p>
                  <p className="whitespace-pre-wrap mt-1">{bc.notes || 'Aucune note'}</p>
               </div>
               
               <div className="w-64 space-y-2">
                 <div className="flex justify-between text-sm font-medium text-gray-800 pt-2 border-t border-gray-200">
                   <span>Total HT</span>
                   <span>{formatMontant(bc.total_ht)}</span>
                 </div>
                 <div className="flex justify-between text-sm text-gray-600">
                   <span>TVA Estimée</span>
                   <span>{formatMontant(bc.total_tva)}</span>
                 </div>
                 <div className="flex justify-between text-lg font-bold text-indigo-700 pt-2 border-t border-indigo-100">
                   <span>Total TTC</span>
                   <span>{formatMontant(bc.total_ttc)}</span>
                 </div>
               </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 mb-2 border-b border-gray-100 pb-2">Fournisseur</h3>
            <Link to={`/fournisseurs/${bc.fournisseur?.id || bc.fournisseur_id}`} className="group block p-3 bg-gray-50 rounded-lg hover:bg-indigo-50 transition-colors border border-gray-100 group-hover:border-indigo-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white border border-gray-200 rounded-full flex items-center justify-center text-indigo-400 shadow-sm">
                  <Building2 size={20} />
                </div>
                <div>
                  <p className="font-semibold text-gray-900 group-hover:text-indigo-700">{bc.fournisseur?.nom || `Fournisseur #${bc.fournisseur_id}`}</p>
                  <p className="text-xs text-gray-500">Consulter fiche</p>
                </div>
              </div>
            </Link>
          </div>

          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 mb-2 border-b border-gray-100 pb-2">Détails Expédition</h3>
            <div className="flex items-center gap-3 text-sm">
              <Clock size={16} className="text-gray-400" />
              <div>
                <p className="text-gray-500">Émission</p>
                <p className="font-medium text-gray-900">{formatDate(bc.date_emission)}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <PackageCheck size={16} className="text-gray-400" />
              <div>
                <p className="text-gray-500">Livraison cible</p>
                <p className="font-medium text-indigo-700">{formatDate(bc.date_livraison_prevue)}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-sm pt-2 border-t border-gray-100">
              <User size={16} className="text-gray-400 mt-1" />
              <div>
                <p className="text-gray-500">Acheteur</p>
                <p className="font-medium text-gray-900">{bc.user?.nom} {bc.user?.prenom}</p>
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
    </div>
    <div className="document-print-area print-only">
      <div className="invoice-print-sheet">
        <PrintableDocumentHeader company={company} title="BON DE COMMANDE" layout={printConfig.layout} logoPosition={printConfig.logoPosition} blocks={printConfig.blocks} />

        {(printConfig.blocks.client !== false || printConfig.blocks.meta !== false) && (
          <section className="invoice-print-meta-row">
            {printConfig.blocks.client !== false && (
              <div className="invoice-print-client">
                <p className="font-bold">Fournisseur :</p>
                <p className="font-bold">{fournisseurName}</p>
                {bc.fournisseur?.adresse && <p>{bc.fournisseur.adresse}</p>}
                {[bc.fournisseur?.code_postal, bc.fournisseur?.ville].filter(Boolean).length > 0 && (
                  <p>{[bc.fournisseur?.code_postal, bc.fournisseur?.ville].filter(Boolean).join(' ')}</p>
                )}
                {bc.fournisseur?.ice && <p>ICE : {bc.fournisseur.ice}</p>}
              </div>
            )}
            {printConfig.blocks.meta !== false && (
              <div className="invoice-print-meta">
                <div><span>Date :</span><strong>{formatDate(bc.date_emission || bc.created_at)}</strong></div>
                <div><span>Numéro :</span><strong>{bc.numero}</strong></div>
                <div><span>Livraison cible :</span><strong>{formatDate(bc.date_livraison_prevue)}</strong></div>
                <div><span>Statut :</span><strong>{bc.statut}</strong></div>
                {printConfig.blocks.reference !== false && <div><span>Référence :</span><strong>{bc.id}</strong></div>}
              </div>
            )}
          </section>
        )}

        {printConfig.blocks.notes !== false && (
          <section className="invoice-print-notes">
            <p className="font-bold">Informations additionnelles :</p>
            <p>{bc.notes || 'Merci de confirmer les disponibilités et délais de livraison.'}</p>
          </section>
        )}

        {printConfig.blocks.table !== false && (
          <table className="invoice-print-table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Quantité</th>
                <th>Qté reçue</th>
                <th>Prix unitaire HT</th>
                <th>% TVA</th>
                <th>Total TVA</th>
                <th>Total TTC</th>
              </tr>
            </thead>
            <tbody>
              {bc.lignes?.map((ligne) => {
                const lineHt = Number(ligne.total_ht || 0);
                const lineTva = Number(ligne.total_tva || lineHt * (Number(ligne.tva || 0) / 100));
                const lineTtc = Number(ligne.total_ttc || lineHt + lineTva);

                return (
                  <tr key={ligne.id}>
                    <td>{ligne.produit_reference ? `${ligne.produit_reference} - ` : ''}{ligne.produit_nom || ligne.description}</td>
                    <td>{ligne.quantite}</td>
                    <td>{ligne.quantite_recue || 0}</td>
                    <td>{formatMontant(ligne.prix_unitaire_ht)}</td>
                    <td>{Number(ligne.tva || 0)} %</td>
                    <td>{formatMontant(lineTva)}</td>
                    <td>{formatMontant(lineTtc)}</td>
                  </tr>
                );
              })}
              {Array.from({ length: Math.max(0, 8 - (bc.lignes?.length || 0)) }).map((_, index) => (
                <tr key={`empty-${index}`} className="invoice-empty-row">
                  <td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {printConfig.blocks.totals !== false && (
          <section className="invoice-print-totals">
            <div><span>Total HT</span><strong>{formatMontant(bc.total_ht)}</strong></div>
            <div><span>Total TVA</span><strong>{formatMontant(bc.total_tva)}</strong></div>
            <div className="invoice-print-grand-total"><span>Total TTC</span><strong>{formatMontant(bc.total_ttc)}</strong></div>
          </section>
        )}

        <PrintableDocumentFooter company={company} roleLabel="Coordonnées" contactLabel="Service achats" contactValue={company?.telephone} blocks={printConfig.blocks} layout={printConfig.layout} />
      </div>
    </div>
    </>
  );
}
