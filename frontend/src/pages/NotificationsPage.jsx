import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Mail, RefreshCcw, Send, TriangleAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import notificationsApi from '../api/notifications';
import { getUsers } from '../api/users';
import useAuthStore from '../store/authStore';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { formatDate, formatMontant } from '../utils/formatters';

const emptyNotification = { user_id: '', type: 'INFO', titre: '', message: '', module: '' };
const emptyMessage = { expediteur_id: '', destinataire_id: '', sujet: '', contenu: '' };

export default function NotificationsPage() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [center, setCenter] = useState({ notifications: [], messages: [], alertes_stock: [], alertes_impayes: [], alertes_echeances: [] });
  const [users, setUsers] = useState([]);
  const [notificationForm, setNotificationForm] = useState(emptyNotification);
  const [messageForm, setMessageForm] = useState(emptyMessage);

  const loadData = async () => {
    setLoading(true);
    try {
      const [centerRes, usersRes] = await Promise.all([
        notificationsApi.getCenter(user?.id || null),
        getUsers(),
      ]);
      setCenter(centerRes?.data || center);
      setUsers(usersRes?.data || []);
      setMessageForm((prev) => ({ ...prev, expediteur_id: user?.id || '' }));
    } catch (error) {
      toast.error(error?.message || 'Erreur chargement notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [user?.id]);

  const createNotification = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await notificationsApi.createNotification(notificationForm);
      toast.success('Notification envoyée');
      setNotificationForm(emptyNotification);
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur notification');
    } finally {
      setSaving(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await notificationsApi.sendMessage({ ...messageForm, expediteur_id: user?.id || messageForm.expediteur_id });
      toast.success('Message envoyé');
      setMessageForm({ ...emptyMessage, expediteur_id: user?.id || '' });
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur message');
    } finally {
      setSaving(false);
    }
  };

  const markNotificationRead = async (id) => {
    await notificationsApi.markNotificationRead(id);
    await loadData();
  };

  const markMessageRead = async (id) => {
    await notificationsApi.markMessageRead(id);
    await loadData();
  };

  const unreadNotifications = center.notifications.filter((item) => !item.lu).length;
  const unreadMessages = center.messages.filter((item) => !item.lu && Number(item.destinataire_id) === Number(user?.id)).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><Bell size={24} className="text-primary-600" /> Notifications et messagerie</h1>
          <p className="mt-1 text-sm text-gray-500">Notifications internes, alertes stock, impayés, échéances et messages utilisateurs.</p>
        </div>
        <button onClick={loadData} className="btn-secondary"><RefreshCcw size={16} /> Actualiser</button>
      </div>

      {loading ? <LoadingSpinner /> : <>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          <Kpi title="Notifications non lues" value={unreadNotifications} />
          <Kpi title="Messages non lus" value={unreadMessages} />
          <Kpi title="Alertes stock" value={center.alertes_stock.length} />
          <Kpi title="Impayés" value={center.alertes_impayes.length} />
          <Kpi title="Échéances" value={center.alertes_echeances.length} />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <form onSubmit={createNotification} className="card space-y-4 p-4">
            <h2 className="font-semibold text-gray-900">Notification interne</h2>
            <UserSelect label="Utilisateur cible" users={users} value={notificationForm.user_id} onChange={(value) => setNotificationForm((prev) => ({ ...prev, user_id: value }))} allowAll />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Select label="Type" value={notificationForm.type} onChange={(value) => setNotificationForm((prev) => ({ ...prev, type: value }))} options={['INFO', 'ALERTE', 'IMPORTANT']} />
              <Input label="Module" value={notificationForm.module} onChange={(value) => setNotificationForm((prev) => ({ ...prev, module: value }))} />
            </div>
            <Input label="Titre" value={notificationForm.titre} onChange={(value) => setNotificationForm((prev) => ({ ...prev, titre: value }))} />
            <textarea className="input min-h-[90px]" value={notificationForm.message} onChange={(e) => setNotificationForm((prev) => ({ ...prev, message: e.target.value }))} placeholder="Message" />
            <button disabled={saving} className="btn-primary"><Bell size={16} /> Envoyer notification</button>
          </form>

          <form onSubmit={sendMessage} className="card space-y-4 p-4">
            <h2 className="font-semibold text-gray-900">Message entre utilisateurs</h2>
            {!user?.id && <UserSelect label="Expéditeur" users={users} value={messageForm.expediteur_id} onChange={(value) => setMessageForm((prev) => ({ ...prev, expediteur_id: value }))} />}
            <UserSelect label="Destinataire" users={users.filter((u) => Number(u.id) !== Number(user?.id))} value={messageForm.destinataire_id} onChange={(value) => setMessageForm((prev) => ({ ...prev, destinataire_id: value }))} />
            <Input label="Sujet" value={messageForm.sujet} onChange={(value) => setMessageForm((prev) => ({ ...prev, sujet: value }))} />
            <textarea className="input min-h-[120px]" value={messageForm.contenu} onChange={(e) => setMessageForm((prev) => ({ ...prev, contenu: e.target.value }))} placeholder="Contenu du message" />
            <button disabled={saving} className="btn-primary"><Send size={16} /> Envoyer message</button>
          </form>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <NotificationsTable rows={center.notifications} onRead={markNotificationRead} />
          <MessagesTable rows={center.messages} currentUserId={user?.id} onRead={markMessageRead} />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <StockAlerts rows={center.alertes_stock} />
          <UnpaidAlerts rows={center.alertes_impayes} />
          <DeadlineAlerts rows={center.alertes_echeances} />
        </div>
      </>}
    </div>
  );
}

function Kpi({ title, value }) { return <div className="card p-4"><p className="text-sm text-gray-500">{title}</p><p className="mt-1 text-2xl font-bold text-gray-900">{value}</p></div>; }
function Input({ label, value, onChange }) { return <div><label className="label">{label}</label><input className="input" value={value} onChange={(e) => onChange(e.target.value)} /></div>; }
function Select({ label, value, onChange, options }) { return <div><label className="label">{label}</label><select className="input" value={value} onChange={(e) => onChange(e.target.value)}>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></div>; }
function UserSelect({ label, users, value, onChange, allowAll = false }) { return <div><label className="label">{label}</label><select className="input" value={value} onChange={(e) => onChange(e.target.value)}>{allowAll && <option value="">Tous les utilisateurs</option>} {!allowAll && <option value="">Sélectionner</option>} {users.map((u) => <option key={u.id} value={u.id}>{u.nom} {u.prenom} - {u.role}</option>)}</select></div>; }

function NotificationsTable({ rows, onRead }) { return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Notifications internes</h2></div><div className="table-container"><table className="table text-sm"><thead><tr><th>Date</th><th>Titre</th><th>Type</th><th></th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className={!r.lu ? 'bg-primary-50/40' : ''}><td>{formatDate(r.created_at, true)}</td><td><p className="font-medium">{r.titre}</p><p className="text-xs text-gray-500">{r.message || '-'}</p></td><td>{r.type}</td><td>{!r.lu && <button className="btn-secondary btn-sm" onClick={() => onRead(r.id)}><CheckCircle2 size={14} /> Lu</button>}</td></tr>)}</tbody></table></div></div>; }
function MessagesTable({ rows, currentUserId, onRead }) { return <div className="card overflow-hidden"><div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Messages</h2></div><div className="table-container"><table className="table text-sm"><thead><tr><th>Date</th><th>Sujet</th><th>De / À</th><th></th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className={!r.lu && Number(r.destinataire_id) === Number(currentUserId) ? 'bg-warning-50/50' : ''}><td>{formatDate(r.created_at, true)}</td><td><p className="font-medium">{r.sujet}</p><p className="text-xs text-gray-500">{r.contenu}</p></td><td>{r.expediteur_nom} → {r.destinataire_nom}</td><td>{!r.lu && Number(r.destinataire_id) === Number(currentUserId) && <button className="btn-secondary btn-sm" onClick={() => onRead(r.id)}><Mail size={14} /> Lu</button>}</td></tr>)}</tbody></table></div></div>; }
function StockAlerts({ rows }) { return <AlertCard title="Alertes stock" rows={rows.map((r) => [`${r.reference} - ${r.nom}`, `Stock ${r.quantite} / seuil ${r.seuil_min}`])} />; }
function UnpaidAlerts({ rows }) { return <AlertCard title="Alertes impayés" rows={rows.map((r) => [`${r.numero} - ${r.client_nom}`, `${formatMontant(r.solde_restant)} · échéance ${formatDate(r.date_echeance)}`])} />; }
function DeadlineAlerts({ rows }) { return <AlertCard title="Alertes échéances" rows={rows.map((r) => [`${r.titre} - ${r.client_nom}`, `${r.type} · ${formatDate(r.date_echeance)}`])} />; }
function AlertCard({ title, rows }) { return <div className="card overflow-hidden"><div className="flex items-center gap-2 border-b border-gray-100 bg-gray-50 p-4"><TriangleAlert size={16} className="text-warning-600" /><h2 className="font-semibold text-gray-900">{title}</h2></div><div className="divide-y divide-gray-100">{rows.length === 0 ? <p className="p-4 text-sm text-gray-500">Aucune alerte</p> : rows.map((row, idx) => <div key={idx} className="p-4"><p className="text-sm font-medium text-gray-900">{row[0]}</p><p className="text-xs text-gray-500">{row[1]}</p></div>)}</div></div>; }
