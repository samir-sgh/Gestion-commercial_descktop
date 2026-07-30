import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Edit, Building2, User, Mail, Phone, MapPin,
  FileText, DollarSign, Send, Plus, TrendingUp, Receipt,
  AlertTriangle, Loader2, Trash2, ShoppingCart
} from 'lucide-react';
import clientsApi from '../api/clients';
import StatusBadge from '../components/shared/StatusBadge';
import StatCard from '../components/shared/StatCard';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';
import { formatMontant } from '../utils/formatters';

export default function ClientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [client, setClient] = useState(null);
  const [stats, setStats] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [newNote, setNewNote] = useState('');
  const [noteLoading, setNoteLoading] = useState(false);

  const formatDateTime = (value) => {
    if (!value) return '—';
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    }).format(new Date(value));
  };

  const loadNotes = async () => {
    try {
      const { data: res } = await clientsApi.getNotes(id);
      setNotes(res.data || []);
    } catch {
      setNotes([]);
    }
  };

  const loadClient = async () => {
    setLoading(true);
    try {
      const [clientRes, statsRes, transRes, notesRes] = await Promise.allSettled([
        clientsApi.getById(id),
        clientsApi.getStats(id),
        clientsApi.getTransactions(id),
        clientsApi.getNotes(id),
      ]);

      if (clientRes.status !== 'fulfilled') {
        throw new Error('Client non trouvé');
      }

      const clientData = clientRes.value.data.data;
      setClient(clientData);

      if (statsRes.status === 'fulfilled') setStats(statsRes.value.data.data);
      if (transRes.status === 'fulfilled') setTransactions(transRes.value.data.data || []);
      if (notesRes.status === 'fulfilled') setNotes(notesRes.value.data.data || []);
    } catch (error) {
      toast.error(error?.message || 'Erreur lors du chargement du client');
      navigate('/clients');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClient();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim()) return;

    setNoteLoading(true);
    try {
      await clientsApi.addNote(id, newNote);
      setNewNote('');
      toast.success('Note ajoutée');
      await loadNotes();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Erreur lors de l\'ajout de la note');
    } finally {
      setNoteLoading(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    try {
      await clientsApi.deleteNote(id, noteId);
      toast.success('Note supprimée');
      await loadNotes();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Erreur lors de la suppression');
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!client) return null;

  const creditLimit = Number(client.limite_credit || 0);
  const unpaid = Number(stats?.montant_impaye || 0);
  const remainingCredit = creditLimit > 0 ? creditLimit - unpaid : null;
  const creditAlert = creditLimit > 0 && unpaid > creditLimit;

  const tabs = [
    { id: 'overview', label: 'Vue d\'ensemble' },
    { id: 'transactions', label: 'Transactions' },
    { id: 'notes', label: `Notes (${notes.length})` },
  ];

  return (
    <div className="space-y-6">
      {creditAlert && (
        <div className="card p-4 border-warning-300 bg-warning-50 flex items-start gap-3">
          <AlertTriangle size={20} className="text-warning-600 mt-0.5" />
          <div>
            <p className="font-semibold text-warning-800">Limite de crédit dépassée</p>
            <p className="text-sm text-warning-700">
              Solde impayé: {formatMontant(unpaid)} / Limite: {formatMontant(creditLimit)}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex items-start gap-4">
          <button onClick={() => navigate('/clients')} className="btn-ghost p-2 rounded-lg mt-1">
            <ArrowLeft size={20} />
          </button>
          <div className="flex items-center gap-4">
            <div className={cn(
              'w-14 h-14 rounded-2xl flex items-center justify-center',
              client.type === 'ENTREPRISE' ? 'bg-accent-50 text-accent-600' : 'bg-primary-50 text-primary-600'
            )}>
              {client.type === 'ENTREPRISE' ? <Building2 size={28} /> : <User size={28} />}
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-bold text-gray-900">
                  {client.nom} {client.prenom || ''}
                </h1>
                <span className={cn('badge', client.actif ? 'badge-info' : 'badge-gray')}>
                  {client.actif ? 'Actif' : 'Inactif'}
                </span>
                <span className={cn('badge', client.type === 'ENTREPRISE' ? 'badge-info' : 'badge-gray')}>
                  {client.type === 'ENTREPRISE' ? 'Entreprise' : 'Particulier'}
                </span>
              </div>
              <p className="text-gray-500 text-sm mt-0.5">
                {client.ville && `${client.ville}`}
                {client.ice && ` • ICE: ${client.ice}`}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link to={`/clients/${id}/edit`} className="btn-primary">
            <Edit size={16} /> Modifier
          </Link>
          <Link to={`/devis/new?client=${id}`} className="btn-secondary">
            <FileText size={16} /> Nouveau devis
          </Link>
          <Link to={`/factures/new?client=${id}`} className="btn-secondary">
            <Receipt size={16} /> Nouvelle facture
          </Link>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard icon={DollarSign} label="CA Total" value={formatMontant(stats.ca_total)} color="success" />
          <StatCard icon={FileText} label="Factures" value={stats.nb_factures} color="accent" />
          <StatCard icon={Receipt} label="Devis" value={stats.nb_devis} color="primary" />
          <StatCard icon={TrendingUp} label="Impayés" value={formatMontant(stats.montant_impaye)} color={stats.montant_impaye > 0 ? 'danger' : 'success'} />
          <StatCard icon={Send} label="Crédit restant" value={remainingCredit !== null ? formatMontant(Math.max(remainingCredit, 0)) : '—'} color={creditAlert ? 'danger' : 'success'} />
        </div>
      )}

      <div className="border-b border-gray-200">
        <nav className="flex gap-6 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'pb-3 text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap',
                activeTab === tab.id ? 'border-accent-500 text-accent-600' : 'border-transparent text-gray-500 hover:text-gray-700'
              )}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="animate-fade-in">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Coordonnées</h3>
              <div className="space-y-3">
                {client.email && (
                  <div className="flex items-center gap-3 text-sm">
                    <div className="w-8 h-8 bg-gray-50 rounded-lg flex items-center justify-center">
                      <Mail size={16} className="text-gray-500" />
                    </div>
                    <div>
                      <p className="text-gray-400 text-xs">Email</p>
                      <a href={`mailto:${client.email}`} className="text-accent-600 hover:underline">{client.email}</a>
                    </div>
                  </div>
                )}
                {client.telephone && (
                  <div className="flex items-center gap-3 text-sm">
                    <div className="w-8 h-8 bg-gray-50 rounded-lg flex items-center justify-center">
                      <Phone size={16} className="text-gray-500" />
                    </div>
                    <div>
                      <p className="text-gray-400 text-xs">Téléphone</p>
                      <a href={`tel:${client.telephone}`} className="text-gray-900">{client.telephone}</a>
                    </div>
                  </div>
                )}
                {(client.adresse || client.ville) && (
                  <div className="flex items-center gap-3 text-sm">
                    <div className="w-8 h-8 bg-gray-50 rounded-lg flex items-center justify-center">
                      <MapPin size={16} className="text-gray-500" />
                    </div>
                    <div>
                      <p className="text-gray-400 text-xs">Adresse</p>
                      <p className="text-gray-900">
                        {client.adresse}{client.adresse && client.ville ? ', ' : ''}{client.ville}
                        {client.code_postal && ` ${client.code_postal}`}
                        {client.pays && client.pays !== 'Maroc' && `, ${client.pays}`}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="card p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Informations fiscales</h3>
              <div className="grid grid-cols-1 gap-3">
                {[
                  { label: 'ICE', value: client.ice },
                  { label: 'Identifiant Fiscal', value: client.if_fiscal },
                  { label: 'Registre de Commerce', value: client.rc },
                  { label: 'Limite de crédit', value: creditLimit ? formatMontant(creditLimit) : null },
                ].filter(item => item.value).map(item => (
                  <div key={item.label} className="flex justify-between items-center py-2 border-b border-gray-50 last:border-0">
                    <span className="text-sm text-gray-500">{item.label}</span>
                    <span className="text-sm font-medium text-gray-900 font-mono">{item.value}</span>
                  </div>
                ))}
                {!client.ice && !client.if_fiscal && !client.rc && (
                  <p className="text-sm text-gray-400 italic">Aucune information fiscale renseignée</p>
                )}
              </div>
            </div>

            {(client.notes || client.notes?.trim()) && (
              <div className="card p-6 lg:col-span-2">
                <h3 className="font-semibold text-gray-900 mb-2">Notes internes</h3>
                <p className="text-sm text-gray-600 whitespace-pre-wrap">{client.notes}</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'transactions' && (
          <div className="card overflow-hidden">
            {transactions.length === 0 ? (
              <div className="p-12 text-center">
                <ShoppingCart size={40} className="mx-auto text-gray-300 mb-3" />
                <p className="text-gray-500">Aucune transaction pour ce client</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Date</th>
                      <th>Statut</th>
                      <th className="text-right">Montant TTC</th>
                      <th className="text-right">Solde</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx, i) => (
                      <tr key={`${tx.doc_type}-${tx.id}-${i}`}>
                        <td>
                          <div className="flex items-center gap-2">
                            <FileText size={14} className="text-gray-400" />
                            <span className="font-medium text-gray-900">{tx.numero}</span>
                            <span className="badge-gray text-[10px]">{tx.doc_type}</span>
                          </div>
                        </td>
                        <td className="text-gray-600">{new Date(tx.date_emission).toLocaleDateString('fr-FR')}</td>
                        <td><StatusBadge status={tx.statut} /></td>
                        <td className="text-right font-medium">{formatMontant(tx.total_ttc)}</td>
                        <td className="text-right">
                          {tx.solde_restant !== undefined ? (
                            <span className={parseFloat(tx.solde_restant) > 0 ? 'text-danger-600' : 'text-success-600'}>
                              {formatMontant(tx.solde_restant)}
                            </span>
                          ) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="space-y-4">
            <form onSubmit={handleAddNote} className="card p-4">
              <textarea
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Ajouter une note interne..."
                className="input"
                rows={3}
              />
              <div className="flex justify-end mt-3">
                <button type="submit" className="btn-primary btn-sm" disabled={noteLoading || !newNote.trim()}>
                  {noteLoading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                  Ajouter
                </button>
              </div>
            </form>

            {notes.length > 0 ? (
              <div className="space-y-3">
                {notes.map((note) => (
                  <div key={note.id} className="card p-4 group">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">{note.contenu}</p>
                        <div className="flex items-center gap-2 mt-2 text-xs text-gray-400 flex-wrap">
                          <span>{note.user_prenom || note.user_nom ? `${note.user_prenom || ''} ${note.user_nom || ''}`.trim() : 'Utilisateur'}</span>
                          <span>•</span>
                          <span>{formatDateTime(note.created_at)}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => handleDeleteNote(note.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-danger-50 text-gray-400 hover:text-danger-500 transition-all"
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="card p-8 text-center">
                <p className="text-gray-400 text-sm">Aucune note pour ce client</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
