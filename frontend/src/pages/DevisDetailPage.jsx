import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Download, Send, CheckCircle, XCircle,
  FileText, Building2, User, Clock, Loader2, ArrowRight
} from 'lucide-react';
import devisApi from '../api/devis';
import StatusBadge, { DEVIS_STATUSES } from '../components/shared/StatusBadge';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import ConfirmDialog from '../components/shared/ConfirmDialog';
import PrintableDocumentHeader from '../components/print/PrintableDocumentHeader';
import PrintableDocumentFooter from '../components/print/PrintableDocumentFooter';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';
import { formatMontant } from '../utils/formatters';
import useSettingsStore from '../store/settingsStore';
import { getPrintableDocConfig } from '../utils/printTemplates';

export default function DevisDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [devis, setDevis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [dialogConfig, setDialogConfig] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [selectedStatut, setSelectedStatut] = useState('');
  const company = useSettingsStore((state) => state.general);

  const getClientFullName = (client, fallbackId) => {
    if (!client) return `Client #${fallbackId}`;

    const fullName = [client.nom, client.prenom].filter(Boolean).join(' ').trim();
    return fullName || `Client #${fallbackId}`;
  };

  const fetchDevis = async () => {
    try {
      const res = await devisApi.getById(id);
      setDevis(res.data);
    } catch (error) {
      toast.error('Devis introuvable');
      navigate('/devis');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDevis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleUpdateStatut = async (nouveauStatut) => {
    setActionLoading(true);
    try {
      await devisApi.updateStatut(id, nouveauStatut);
      toast.success(`Statut mis à jour : ${nouveauStatut}`);
      setSelectedStatut('');
      fetchDevis(); // Rafraîchir
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors de la mise à jour');
    } finally {
      setActionLoading(false);
      setDialogConfig(null);
    }
  };

  const handleConvertir = async () => {
    setActionLoading(true);
    try {
      const res = await devisApi.convertir(id);
      toast.success('Devis converti en facture avec succès !');
      // Rediriger vers la nouvelle facture
      // Note: On suppose que la route /factures/:id existera
      navigate(`/factures/${res.data.facture_id}`);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors de la conversion');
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
  if (!devis) return null;

  const formatDate = (dateStr) => new Intl.DateTimeFormat('fr-FR').format(new Date(dateStr));

  const isExpired = new Date() > new Date(devis.date_validite) && devis.statut !== 'CONVERTI' && devis.statut !== 'ACCEPTE';
  const clientName = getClientFullName(devis.client, devis.client_id);
  const validityDays = devis.date_emission && devis.date_validite
    ? Math.max(0, Math.round((new Date(devis.date_validite) - new Date(devis.date_emission)) / 86400000))
    : null;
  const printConfig = getPrintableDocConfig(company, 'devis');

  return (
    <>
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/devis')} className="btn-ghost p-2 rounded-lg hide-on-print"><ArrowLeft size={20} /></button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">Devis {devis.numero}</h1>
              <StatusBadge status={devis.statut} />
              {isExpired && <span className="badge bg-danger-50 text-danger-700">Expiré</span>}
            </div>
            <p className="text-gray-500 text-sm mt-0.5">Créé le {formatDate(devis.created_at)}</p>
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
          
          {devis.statut === 'BROUILLON' && (
            <button 
              onClick={() => setDialogConfig({ action: () => handleUpdateStatut('ENVOYE'), title: 'Marquer comme envoyé ?', msg: 'Avez-vous bien transmis ce devis au client ?' })} 
              className="btn-secondary text-primary-600 bg-primary-50 border-primary-200 hover:bg-primary-100"
            >
              <Send size={16} /> Marquer Envoyé
            </button>
          )}

          {devis.statut === 'ENVOYE' && (
            <>
              <button 
                onClick={() => setDialogConfig({ action: () => handleUpdateStatut('REFUSE'), title: 'Devis Refusé ?', msg: 'Le client a-t-il refusé cette proposition ?' })} 
                className="btn-secondary text-danger-600 bg-danger-50 hover:bg-danger-100 border-danger-200"
              >
                <XCircle size={16} /> Refusé
              </button>
              <button 
                onClick={() => setDialogConfig({ action: () => handleUpdateStatut('ACCEPTE'), title: 'Devis Accepté ?', msg: 'Super ! Voulez-vous marquer ce devis comme accepté ?' })} 
                className="btn-secondary text-success-600 bg-success-50 hover:bg-success-100 border-success-200"
              >
                <CheckCircle size={16} /> Accepté
              </button>
            </>
          )}

          {devis.statut === 'ACCEPTE' && (
            <button 
              onClick={() => setDialogConfig({ action: handleConvertir, title: 'Convertir en Facture', msg: 'Une facture sera générée avec l\'intégralité des lignes de ce devis. Continuer ?' })} 
              className="btn-primary bg-accent-600 hover:bg-accent-700"
            >
              <ArrowRight size={16} /> Convertir en Facture
            </button>
          )}

          <div className="flex items-center gap-2">
            <select
              value={selectedStatut}
              onChange={(e) => setSelectedStatut(e.target.value)}
              className="input text-sm py-2 w-auto"
            >
              <option value="">Changer le statut</option>
              {DEVIS_STATUSES.filter((statut) => statut.value !== devis.statut).map((statut) => (
                <option key={statut.value} value={statut.value}>{statut.label}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedStatut || actionLoading}
              onClick={() => setDialogConfig({ action: () => handleUpdateStatut(selectedStatut), title: 'Mettre à jour le statut ?', msg: `Passer ce devis au statut ${selectedStatut} ?` })}
              className="btn-secondary"
            >
              Mettre à jour
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Colonne Principale: Lignes et Montants */}
        <div className="md:col-span-2 space-y-6">
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-gray-100 bg-gray-50">
              <h2 className="font-semibold text-gray-900 flex items-center gap-2"><FileText size={18} /> Détail des articles</h2>
            </div>
            <div className="p-0 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50/50">
                  <tr className="text-gray-500 uppercase tracking-wider text-xs border-b border-gray-100">
                    <th className="px-4 py-3 font-semibold">Article</th>
                    <th className="px-4 py-3 font-semibold text-right">Qté</th>
                    <th className="px-4 py-3 font-semibold text-right">Prix U. HT</th>
                    <th className="px-4 py-3 font-semibold text-right">Remise</th>
                    <th className="px-4 py-3 font-semibold text-right">Total HT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {devis.lignes?.map((ligne) => (
                    <tr key={ligne.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{ligne.produit?.reference ? `${ligne.produit.reference} - ` : ''}{ligne.description}</p>
                      </td>
                      <td className="px-4 py-3 text-right text-gray-600">{ligne.quantite}</td>
                      <td className="px-4 py-3 text-right text-gray-600">{formatMontant(ligne.prix_unitaire_ht)}</td>
                      <td className="px-4 py-3 text-right text-gray-600">{parseFloat(ligne.remise) > 0 ? `${parseFloat(ligne.remise)}%` : '-'}</td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900">{formatMontant(ligne.total_ht)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-gray-50 border-t border-gray-100 p-6 flex flex-col md:flex-row justify-between">
               <div className="text-gray-500 text-sm max-w-sm mb-4 md:mb-0">
                  <p className="font-medium text-gray-700">Notes pour le client :</p>
                  <p className="whitespace-pre-wrap mt-1">{devis.notes_client || 'Aucune note spécifique'}</p>
               </div>
               
               <div className="w-64 space-y-2">
                 <div className="flex justify-between text-sm text-gray-600">
                   <span>Sous-total HT</span>
                   <span>{formatMontant(parseFloat(devis.total_ht) / (1 - parseFloat(devis.remise_globale)/100))}</span>
                 </div>
                 {parseFloat(devis.remise_globale) > 0 && (
                   <div className="flex justify-between text-sm text-danger-600">
                     <span>Remise globale ({parseFloat(devis.remise_globale)}%)</span>
                     <span>-{formatMontant((parseFloat(devis.total_ht) / (1 - parseFloat(devis.remise_globale)/100)) - parseFloat(devis.total_ht))}</span>
                   </div>
                 )}
                 <div className="flex justify-between text-sm font-medium text-gray-800 pt-2 border-t border-gray-200">
                   <span>Total HT</span>
                   <span>{formatMontant(devis.total_ht)}</span>
                 </div>
                 <div className="flex justify-between text-sm text-gray-600">
                   <span>Total TVA</span>
                   <span>{formatMontant(devis.total_tva)}</span>
                 </div>
                 <div className="flex justify-between text-lg font-bold text-accent-700 pt-2 border-t border-gray-200">
                   <span>Total TTC</span>
                   <span>{formatMontant(devis.total_ttc)}</span>
                 </div>
               </div>
            </div>
          </div>
        </div>

        {/* Colonne Droite: Infos Client & Metadatas */}
        <div className="space-y-6">
          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 mb-2 border-b border-gray-100 pb-2">Informations Client</h3>
             {devis.client?.id ? (
               <Link to={`/clients/${devis.client.id}`} className="group block p-3 bg-gray-50 rounded-lg hover:bg-accent-50 transition-colors border border-gray-100 group-hover:border-accent-100">
                 <div className="flex items-center gap-3">
                   <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-gray-400 border border-gray-200 shadow-sm">
                     {devis.client?.type === 'ENTREPRISE' ? <Building2 size={20} /> : <User size={20} />}
                   </div>
                   <div>
                  <p className="font-semibold text-gray-900 group-hover:text-accent-700">{getClientFullName(devis.client, devis.client_id)}</p>
                     <p className="text-xs text-gray-500">Voir la fiche complète</p>
                   </div>
                 </div>
               </Link>
             ) : (
               <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                 <div className="flex items-center gap-3">
                   <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-gray-400 border border-gray-200 shadow-sm">
                     <User size={20} />
                   </div>
                   <div>
                     <p className="font-semibold text-gray-900">{getClientFullName(devis.client, devis.client_id)}</p>
                     <p className="text-xs text-gray-500">Client supprimé ou introuvable</p>
                   </div>
                 </div>
               </div>
             )}
          </div>

          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 mb-2 border-b border-gray-100 pb-2">Détails du document</h3>
            
            <div className="flex items-center gap-3 text-sm">
              <Clock size={16} className="text-gray-400" />
              <div>
                <p className="text-gray-500">Date d'émission</p>
                <p className="font-medium text-gray-900">{formatDate(devis.date_emission)}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-sm">
              <FileText size={16} className="text-gray-400" />
              <div>
                <p className="text-gray-500">Date de validité</p>
                <p className={cn("font-medium", isExpired ? "text-danger-600" : "text-gray-900")}>
                  {formatDate(devis.date_validite)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 text-sm pt-2 border-t border-gray-100">
              <User size={16} className="text-gray-400 mt-1" />
              <div>
                <p className="text-gray-500">Créé par</p>
                <p className="font-medium text-gray-900">Utilisateur système</p>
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
        <PrintableDocumentHeader company={company} title="DEVIS" layout={printConfig.layout} logoPosition={printConfig.logoPosition} blocks={printConfig.blocks} />

        {(printConfig.blocks.client !== false || printConfig.blocks.meta !== false) && (
          <section className="invoice-print-meta-row">
            {printConfig.blocks.client !== false && (
              <div className="invoice-print-client">
                <p className="font-bold">Client :</p>
                <p className="font-bold">{clientName}</p>
                {devis.client?.adresse && <p>{devis.client.adresse}</p>}
                {[devis.client?.code_postal, devis.client?.ville].filter(Boolean).length > 0 && (
                  <p>{[devis.client?.code_postal, devis.client?.ville].filter(Boolean).join(' ')}</p>
                )}
                {devis.client?.ice && <p>ICE : {devis.client.ice}</p>}
              </div>
            )}

            {printConfig.blocks.meta !== false && (
              <div className="invoice-print-meta">
                <div><span>Date :</span><strong>{formatDate(devis.date_emission)}</strong></div>
                <div><span>Numéro de devis :</span><strong>{devis.numero}</strong></div>
                <div><span>Validité :</span><strong>{formatDate(devis.date_validite)}</strong></div>
                <div><span>Délai :</span><strong>{validityDays !== null ? `${validityDays} jours` : '—'}</strong></div>
                {printConfig.blocks.reference !== false && <div><span>Référence :</span><strong>{devis.id}</strong></div>}
              </div>
            )}
          </section>
        )}

        {printConfig.blocks.notes !== false && (
          <section className="invoice-print-notes">
            <p className="font-bold">Informations additionnelles :</p>
            <p>{devis.notes_client || 'Prix valables pendant la durée indiquée sur le devis.'}</p>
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
              {devis.lignes?.map((ligne) => {
                const lineHt = Number(ligne.total_ht || 0);
                const lineTva = Number(ligne.total_tva || lineHt * (Number(ligne.tva || 0) / 100));
                const lineTtc = Number(ligne.total_ttc || lineHt + lineTva);

                return (
                  <tr key={ligne.id}>
                    <td>{ligne.produit?.reference ? `${ligne.produit.reference} - ` : ''}{ligne.description}</td>
                    <td>{ligne.quantite}</td>
                    <td>{ligne.produit?.unite_abreviation || ligne.unite_abreviation || 'pcs'}</td>
                    <td>{formatMontant(ligne.prix_unitaire_ht)}</td>
                    <td>{Number(ligne.tva || 0)} %</td>
                    <td>{formatMontant(lineTva)}</td>
                    <td>{formatMontant(lineTtc)}</td>
                  </tr>
                );
              })}
              {Array.from({ length: Math.max(0, 8 - (devis.lignes?.length || 0)) }).map((_, index) => (
                <tr key={`empty-${index}`} className="invoice-empty-row">
                  <td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {printConfig.blocks.totals !== false && (
          <section className="invoice-print-totals">
            <div><span>Total HT</span><strong>{formatMontant(devis.total_ht)}</strong></div>
            <div><span>Total TVA</span><strong>{formatMontant(devis.total_tva)}</strong></div>
            <div className="invoice-print-grand-total"><span>Total TTC</span><strong>{formatMontant(devis.total_ttc)}</strong></div>
          </section>
        )}

        <PrintableDocumentFooter company={company} roleLabel="Coordonnées" contactLabel="Service commercial" contactValue={company?.telephone} blocks={printConfig.blocks} layout={printConfig.layout} />
      </div>
    </div>
    </>
  );
}
