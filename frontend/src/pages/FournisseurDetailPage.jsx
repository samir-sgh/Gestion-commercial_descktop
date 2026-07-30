import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Edit,
  FileText,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  ShoppingCart,
  Timer,
  User,
} from 'lucide-react';
import fournisseursApi from '../api/fournisseurs';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';
import { formatMontant } from '../utils/formatters';

export default function FournisseurDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [fournisseur, setFournisseur] = useState(null);
  const [productPrices, setProductPrices] = useState([]);
  const [purchaseHistory, setPurchaseHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadFournisseur = async () => {
      try {
        const [detailRes, pricesRes, historyRes] = await Promise.all([
          fournisseursApi.getById(id),
          fournisseursApi.getProductPrices(id),
          fournisseursApi.getPurchaseHistory(id),
        ]);
        const { data } = detailRes;
        setFournisseur(data);
        setProductPrices(pricesRes?.data || []);
        setPurchaseHistory(historyRes?.data || []);
      } catch (error) {
        toast.error('Fournisseur introuvable');
        navigate('/fournisseurs');
      } finally {
        setLoading(false);
      }
    };

    loadFournisseur();
  }, [id, navigate]);

  const formatDate = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('fr-FR').format(date);
  };

  if (loading) return <LoadingSpinner />;
  if (!fournisseur) return null;

  const isEntreprise = fournisseur.type === 'ENTREPRISE';

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/fournisseurs')} className="btn-ghost rounded-lg p-2">
            <ArrowLeft size={20} />
          </button>

          <div className={cn('flex h-14 w-14 items-center justify-center rounded-2xl', isEntreprise ? 'bg-indigo-100 text-indigo-700' : 'bg-amber-100 text-amber-700')}>
            {isEntreprise ? <Building2 size={26} /> : <User size={26} />}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">{fournisseur.nom}</h1>
              <span className={cn('badge', isEntreprise ? 'bg-indigo-100 text-indigo-700' : 'bg-amber-100 text-amber-700')}>
                {isEntreprise ? 'Entreprise' : 'Particulier'}
              </span>
              <span className={cn('badge', fournisseur.actif ? 'bg-success-50 text-success-700' : 'bg-gray-100 text-gray-600')}>
                {fournisseur.actif ? 'Actif' : 'Inactif'}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-gray-500">Fiche fournisseur</p>
          </div>
        </div>

        <Link to={`/fournisseurs/${fournisseur.id}/edit`} className="btn-secondary">
          <Edit size={16} /> Modifier
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6">
            <h2 className="mb-4 border-b border-gray-100 pb-2 text-lg font-semibold text-gray-900">Coordonnées</h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <InfoItem icon={Mail} label="Email" value={fournisseur.email || '—'} />
              <InfoItem icon={Phone} label="Téléphone" value={fournisseur.telephone || '—'} />
              <InfoItem icon={MapPin} label="Ville" value={fournisseur.ville || '—'} />
              <InfoItem icon={Timer} label="Délai livraison" value={fournisseur.delai_livraison != null ? `${fournisseur.delai_livraison} jours` : '—'} />
            </div>

            <div className="mt-5 rounded-xl border border-gray-100 bg-gray-50 p-4">
              <p className="mb-1 text-sm font-medium text-gray-500">Adresse</p>
              <p className="whitespace-pre-wrap text-sm font-semibold text-gray-900">{fournisseur.adresse || '—'}</p>
            </div>
          </div>

          {isEntreprise && (
            <div className="card p-6">
              <h2 className="mb-4 border-b border-gray-100 pb-2 text-lg font-semibold text-gray-900">Informations légales</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <InfoItem icon={FileText} label="ICE" value={fournisseur.ice || '—'} mono />
                <InfoItem icon={FileText} label="RC" value={fournisseur.rc || '—'} mono />
              </div>
            </div>
          )}

          <div className="card p-6">
            <h2 className="mb-4 border-b border-gray-100 pb-2 text-lg font-semibold text-gray-900">Achats liés</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Link to={`/bons-commande?fournisseur_id=${fournisseur.id}`} className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 transition-colors hover:bg-indigo-50">
                <div className="mb-2 flex items-center gap-2 text-indigo-700">
                  <ShoppingCart size={18} />
                  <span className="font-semibold">Bons de commande</span>
                </div>
                <p className="text-sm text-gray-600">Voir les commandes associées à ce fournisseur.</p>
              </Link>

              <Link to={`/receptions?fournisseur_id=${fournisseur.id}`} className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 transition-colors hover:bg-emerald-50">
                <div className="mb-2 flex items-center gap-2 text-emerald-700">
                  <PackageCheck size={18} />
                  <span className="font-semibold">Bons de réceptions</span>
                </div>
                <p className="text-sm text-gray-600">Voir les réceptions enregistrées depuis ce fournisseur.</p>
              </Link>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-gray-100 p-5">
              <h2 className="text-lg font-semibold text-gray-900">Prix fournisseur par produit</h2>
              <p className="text-sm text-gray-500">Catalogue prix et références propres à ce fournisseur.</p>
            </div>
            <div className="table-container rounded-none border-0">
              <table className="table">
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th>Réf. fournisseur</th>
                    <th className="text-right">Prix achat</th>
                    <th>Délai</th>
                    <th>Défaut</th>
                  </tr>
                </thead>
                <tbody>
                  {productPrices.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-gray-400">Aucun prix fournisseur enregistré.</td>
                    </tr>
                  ) : productPrices.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="font-medium text-gray-900">{item.produit_nom}</div>
                        <div className="text-xs text-gray-400">{item.produit_reference || '-'}</div>
                      </td>
                      <td className="font-mono text-sm">{item.reference_fournisseur || '-'}</td>
                      <td className="text-right font-semibold">{formatMontant(item.prix_achat)}</td>
                      <td>{item.delai_livraison != null ? `${item.delai_livraison} j` : '-'}</td>
                      <td>{item.is_default ? <span className="badge badge-success">Oui</span> : <span className="badge bg-gray-100 text-gray-600">Non</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-gray-100 p-5">
              <h2 className="text-lg font-semibold text-gray-900">Historique achats fournisseur</h2>
              <p className="text-sm text-gray-500">Commandes et réceptions liées à ce fournisseur.</p>
            </div>
            <div className="table-container rounded-none border-0">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Document</th>
                    <th>Produit</th>
                    <th className="text-right">Qté</th>
                    <th className="text-right">Prix HT</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {purchaseHistory.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-gray-400">Aucun historique achat.</td>
                    </tr>
                  ) : purchaseHistory.slice(0, 100).map((item, index) => (
                    <tr key={`${item.type_document}-${item.id}-${index}`}>
                      <td className="text-sm text-gray-500">{formatDate(item.date_document)}</td>
                      <td>
                        <div className="font-semibold text-gray-900">{item.numero}</div>
                        <div className="text-xs text-gray-400">{item.type_document}</div>
                      </td>
                      <td>
                        <div className="font-medium text-gray-900">{item.produit_nom || '-'}</div>
                        <div className="text-xs text-gray-400">{item.produit_reference || '-'}</div>
                      </td>
                      <td className="text-right font-mono">{item.quantite}</td>
                      <td className="text-right">{item.prix_unitaire_ht != null ? formatMontant(item.prix_unitaire_ht) : '-'}</td>
                      <td><span className="badge bg-gray-100 text-gray-700">{item.statut}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-5">
            <h3 className="mb-4 border-b border-gray-100 pb-2 font-semibold text-gray-900">Informations</h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-2 text-gray-500"><CalendarDays size={15} /> Création</span>
                <span className="font-medium text-gray-900">{formatDate(fournisseur.created_at)}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-gray-500">Identifiant</span>
                <span className="font-mono text-xs font-medium text-gray-900">#{fournisseur.id}</span>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="mb-3 font-semibold text-gray-900">Actions rapides</h3>
            <div className="space-y-2">
              <Link to="/bons-commande/new" className="btn-secondary w-full justify-center">
                <ShoppingCart size={16} /> Nouvelle commande
              </Link>
              <Link to="/receptions/new" className="btn-secondary w-full justify-center">
                <PackageCheck size={16} /> Nouvelle réception
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoItem({ icon: Icon, label, value, mono = false }) {
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-4">
      <div className="mb-2 flex items-center gap-2 text-sm text-gray-500">
        <Icon size={15} />
        {label}
      </div>
      <p className={cn('font-semibold text-gray-900', mono && 'font-mono')}>{value}</p>
    </div>
  );
}
