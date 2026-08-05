import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Download, FileText, Building2, User, Clock, PackageCheck, AlertTriangle
} from 'lucide-react';
import bonsReceptionApi from '../api/bonsReception';
import StatusBadge from '../components/shared/StatusBadge';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import PrintableDocumentHeader from '../components/print/PrintableDocumentHeader';
import PrintableDocumentFooter from '../components/print/PrintableDocumentFooter';
import toast from 'react-hot-toast';
import useSettingsStore from '../store/settingsStore';
import { getPrintableDocConfig } from '../utils/printTemplates';

export default function BonReceptionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [br, setBr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [statutDraft, setStatutDraft] = useState('');
  const company = useSettingsStore((state) => state.general);

  const fetchBr = async () => {
    try {
      const { data: res } = await bonsReceptionApi.getById(id);
      setBr(res);
      setStatutDraft(res.statut || '');
    } catch (error) {
      toast.error('Réception introuvable');
      navigate('/receptions');
    } finally {
      setLoading(false);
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

  useEffect(() => {
    fetchBr();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleUpdateStatut = async (nouveauStatut) => {
    setActionLoading(true);
    try {
      await bonsReceptionApi.updateStatut(id, nouveauStatut);
      setStatutDraft(nouveauStatut);
      toast.success('Statut mis à jour');
      fetchBr();
    } catch (error) {
      toast.error(error?.message || 'Erreur lors de la mise à jour');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!br) return null;

  const formatDate = (dateStr) => dateStr ? new Intl.DateTimeFormat('fr-FR').format(new Date(dateStr)) : '—';
  const fournisseurName = br.fournisseur?.nom || `Fournisseur #${br.fournisseur_id}`;
  const printConfig = getPrintableDocConfig(company, 'br');

  return (
    <>
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/receptions')} className="btn-ghost p-2 rounded-lg text-emerald-600"><ArrowLeft size={20} /></button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">Réception {br.numero}</h1>
              <StatusBadge status={br.statut} />
            </div>
            {br.bon_commande_origine && (
              <p className="text-gray-500 text-sm mt-0.5">
                Reliée à la <Link to={`/bons-commande/${br.bon_commande_origine.id}`} className="hover:text-indigo-600 font-medium">Commande {br.bon_commande_origine.numero}</Link>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select value={statutDraft} onChange={(e) => setStatutDraft(e.target.value)} className="input text-sm py-2 min-w-[170px]">
            <option value="EN_ATTENTE">En attente</option>
            <option value="VALIDE">Validé</option>
            <option value="PARTIEL">Partiel</option>
          </select>
          <button onClick={() => handleUpdateStatut(statutDraft)} disabled={actionLoading || statutDraft === br.statut} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
            {actionLoading ? 'Mise à jour...' : 'Mettre à jour'}
          </button>
          <button onClick={handleDownloadPdf} className="btn-secondary" disabled={downloadingPdf}>
            <Download size={16} /> {downloadingPdf ? 'Génération...' : 'PDF'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="card overflow-hidden border-emerald-100">
            <div className="p-4 border-b border-emerald-50 bg-emerald-50/30">
              <h2 className="font-semibold text-emerald-900 flex items-center gap-2"><PackageCheck size={18} /> Lignes Réceptionnées (Stock mis à jour)</h2>
            </div>
            <div className="p-0 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50/50">
                  <tr className="text-gray-500 uppercase tracking-wider text-xs border-b border-gray-100">
                    <th className="px-4 py-3 font-semibold">Produit</th>
                    <th className="px-4 py-3 font-semibold text-right">Qté Attendue</th>
                    <th className="px-4 py-3 font-semibold text-right text-success-600">Qté Reçue</th>
                    <th className="px-4 py-3 font-semibold text-center">Statut Ligne</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {br.lignes?.map((ligne) => {
                     const isMissing = parseFloat(ligne.quantite_recue) < parseFloat(ligne.quantite_attendue);
                     const isOver = parseFloat(ligne.quantite_recue) > parseFloat(ligne.quantite_attendue) && parseFloat(ligne.quantite_attendue) > 0;
                     return (
                        <tr key={ligne.id} className="hover:bg-gray-50/50 transition-colors">
                            <td className="px-4 py-3">
                                <p className="font-medium text-gray-900">
                                  {ligne.produit_reference ? `${ligne.produit_reference} - ` : ''}
                                  {ligne.produit_nom || ligne.description}
                                </p>
                            </td>
                            <td className="px-4 py-3 text-right text-gray-500 font-medium">{ligne.quantite_attendue > 0 ? ligne.quantite_attendue : 'N/A'}</td>
                            <td className="px-4 py-3 text-right font-bold text-success-700">{ligne.quantite_recue}</td>
                            <td className="px-4 py-3 text-center">
                                {isMissing && <span className="text-xs font-medium text-danger-600 bg-danger-50 px-2 py-1 rounded">Réception partielle</span>}
                                {isOver && <span className="text-xs font-medium text-warning-600 bg-warning-50 px-2 py-1 rounded">Surplus</span>}
                                {!isMissing && !isOver && <span className="text-xs font-medium text-gray-500">Conforme</span>}
                            </td>
                        </tr>
                     )
                  })}
                </tbody>
              </table>
            </div>

            <div className="bg-gray-50 border-t border-gray-100 p-6">
               <div className="text-gray-500 text-sm">
                  <p className="font-medium text-gray-700">Notes d'inspection :</p>
                  <p className="whitespace-pre-wrap mt-1">{br.notes || 'Aucune note'}</p>
               </div>
            </div>
          </div>
          
          <div className="rounded-lg bg-gray-50 border border-gray-200 p-4 flex items-start gap-4">
              <AlertTriangle className="text-gray-400 mt-0.5" size={20} />
              <p className="text-sm text-gray-600">
                  L'enregistrement de ce bon a automatiquement mis à jour les stocks dans le module **Produits & Stock**. Si cette réception fait suite à une commande, les reliquats ont également été mis à jour.
              </p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 mb-2 border-b border-gray-100 pb-2">Expéditeur</h3>
            <Link to={`/fournisseurs/${br.fournisseur?.id || br.fournisseur_id}`} className="group block p-3 bg-gray-50 rounded-lg hover:bg-emerald-50 transition-colors border border-gray-100 group-hover:border-emerald-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white border border-gray-200 rounded-full flex items-center justify-center text-emerald-400 shadow-sm">
                  <Building2 size={20} />
                </div>
                <div>
                  <p className="font-semibold text-gray-900 group-hover:text-emerald-700">{br.fournisseur?.nom || `Fournisseur #${br.fournisseur_id}`}</p>
                  <p className="text-xs text-gray-500">Consulter fiche</p>
                </div>
              </div>
            </Link>
          </div>

          <div className="card p-5 space-y-4">
            <h3 className="font-semibold text-gray-900 mb-2 border-b border-gray-100 pb-2">Détails Enregistrement</h3>
            <div className="flex items-center gap-3 text-sm">
              <Clock size={16} className="text-gray-400" />
              <div>
                <p className="text-gray-500">Date réception</p>
                <p className="font-medium text-gray-900">{formatDate(br.date)}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-sm pt-2 border-t border-gray-100">
              <User size={16} className="text-gray-400 mt-1" />
              <div>
                <p className="text-gray-500">Magasinier / Opérateur</p>
                <p className="font-medium text-gray-900">{br.user?.nom} {br.user?.prenom}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div className="document-print-area print-only">
      <div className="invoice-print-sheet">
        <PrintableDocumentHeader company={company} title="BON DE RÉCEPTION" layout={printConfig.layout} logoPosition={printConfig.logoPosition} blocks={printConfig.blocks} />

        {(printConfig.blocks.client !== false || printConfig.blocks.meta !== false) && (
          <section className="invoice-print-meta-row">
            {printConfig.blocks.client !== false && (
              <div className="invoice-print-client">
                <p className="font-bold">Fournisseur :</p>
                <p className="font-bold">{fournisseurName}</p>
                {br.fournisseur?.adresse && <p>{br.fournisseur.adresse}</p>}
                {[br.fournisseur?.code_postal, br.fournisseur?.ville].filter(Boolean).length > 0 && (
                  <p>{[br.fournisseur?.code_postal, br.fournisseur?.ville].filter(Boolean).join(' ')}</p>
                )}
                {br.fournisseur?.ice && <p>ICE : {br.fournisseur.ice}</p>}
              </div>
            )}
            {printConfig.blocks.meta !== false && (
              <div className="invoice-print-meta">
                <div><span>Date réception :</span><strong>{formatDate(br.date)}</strong></div>
                <div><span>Numéro :</span><strong>{br.numero}</strong></div>
                <div><span>Commande liée :</span><strong>{br.bon_commande_origine?.numero || '—'}</strong></div>
                <div><span>Statut :</span><strong>{br.statut}</strong></div>
                {printConfig.blocks.reference !== false && <div><span>Référence :</span><strong>{br.id}</strong></div>}
              </div>
            )}
          </section>
        )}

        {printConfig.blocks.notes !== false && (
          <section className="invoice-print-notes">
            <p className="font-bold">Notes d'inspection :</p>
            <p>{br.notes || 'Aucune note.'}</p>
          </section>
        )}

        {printConfig.blocks.table !== false && (
          <table className="invoice-print-table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Qté attendue</th>
                <th>Qté reçue</th>
                <th>Écart</th>
                <th>Statut ligne</th>
              </tr>
            </thead>
            <tbody>
              {br.lignes?.map((ligne) => {
                const expected = Number(ligne.quantite_attendue || 0);
                const received = Number(ligne.quantite_recue || 0);
                const gap = expected > 0 ? received - expected : received;
                const status = expected > 0 && received < expected
                  ? 'Partielle'
                  : expected > 0 && received > expected
                    ? 'Surplus'
                    : 'Conforme';

                return (
                  <tr key={ligne.id}>
                    <td>{ligne.produit_reference ? `${ligne.produit_reference} - ` : ''}{ligne.produit_nom || ligne.description}</td>
                    <td>{expected > 0 ? expected : 'N/A'}</td>
                    <td>{received}</td>
                    <td>{gap}</td>
                    <td>{status}</td>
                  </tr>
                );
              })}
              {Array.from({ length: Math.max(0, 10 - (br.lignes?.length || 0)) }).map((_, index) => (
                <tr key={`empty-${index}`} className="invoice-empty-row">
                  <td>&nbsp;</td><td></td><td></td><td></td><td></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {printConfig.blocks.notes !== false && (
          <section className="invoice-print-notes">
            <p className="font-bold">Validation stock :</p>
            <p>Ce bon de réception confirme les quantités reçues et enregistrées dans le stock.</p>
          </section>
        )}

        <PrintableDocumentFooter company={company} roleLabel="Coordonnées" contactLabel="Service réception" contactValue={company?.telephone} blocks={printConfig.blocks} layout={printConfig.layout} />
      </div>
    </div>
    </>
  );
}
