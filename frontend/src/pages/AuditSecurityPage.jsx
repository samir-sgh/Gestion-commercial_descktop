import { useEffect, useState } from 'react';
import { Database, History, KeyRound, RefreshCcw, RotateCcw, Shield, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import securityApi from '../api/security';
import parametresApi from '../api/parametres';
import permissionsApi from '../api/permissions';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import { PERMISSIONS, ROLES } from '../constants/permissions';
import { formatDate } from '../utils/formatters';

export default function AuditSecurityPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logs, setLogs] = useState([]);
  const [audits, setAudits] = useState([]);
  const [passwordStatus, setPasswordStatus] = useState(null);
  const [backups, setBackups] = useState([]);
  const [permissionsMatrix, setPermissionsMatrix] = useState({});

  const loadData = async () => {
    setLoading(true);
    try {
      const [logsRes, auditsRes, passwordRes, backupsRes, permissionsRes] = await Promise.all([
        securityApi.getActionLogs(),
        securityApi.getAuditHistory(),
        securityApi.getPasswordStatus(),
        parametresApi.listBackups(),
        permissionsApi.getMatrix(),
      ]);
      setLogs(logsRes?.data || []);
      setAudits(auditsRes?.data || []);
      setPasswordStatus(passwordRes?.data || {});
      setBackups(backupsRes?.data || []);
      setPermissionsMatrix(permissionsRes?.data || {});
    } catch (error) {
      toast.error(error?.message || 'Erreur chargement audit sécurité');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const restoreBackup = async (filename) => {
    if (!window.confirm(`Restaurer la sauvegarde ${filename} ? Une copie avant restauration sera créée.`)) return;
    setSaving(true);
    try {
      await securityApi.restoreBackup(filename);
      toast.success('Sauvegarde restaurée. Redémarrez l’application si nécessaire.');
      await loadData();
    } catch (error) {
      toast.error(error?.message || 'Erreur restauration sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><Shield size={24} className="text-primary-600" /> Audit et sécurité</h1>
          <p className="mt-1 text-sm text-gray-500">Actions, modifications, rôles, permissions, sauvegardes et mots de passe hashés.</p>
        </div>
        <button onClick={loadData} className="btn-secondary"><RefreshCcw size={16} /> Actualiser</button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <Kpi title="Actions journalisées" value={logs.length} icon={<History size={18} />} />
        <Kpi title="Modifications audit" value={audits.length} icon={<ShieldCheck size={18} />} />
        <Kpi title="Utilisateurs hashés" value={passwordStatus?.hashed_users || 0} icon={<KeyRound size={18} />} />
        <Kpi title="Sauvegardes" value={backups.length} icon={<Database size={18} />} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Journal complet des actions</h2></div>
          <div className="table-container max-h-[420px] overflow-auto"><table className="table text-sm"><thead><tr><th>Date</th><th>Utilisateur</th><th>Module</th><th>Action</th><th>Statut</th></tr></thead><tbody>{logs.map((log) => <tr key={log.id}><td>{formatDate(log.created_at, true)}</td><td>{log.user_nom}</td><td>{log.module}</td><td>{log.action}</td><td><span className="badge badge-gray">{log.status}</span></td></tr>)}</tbody></table></div>
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Historique modifications</h2></div>
          <div className="table-container max-h-[420px] overflow-auto"><table className="table text-sm"><thead><tr><th>Date</th><th>Utilisateur</th><th>Module</th><th>Champ/action</th><th>Détail</th></tr></thead><tbody>{audits.map((audit) => <tr key={audit.id}><td>{formatDate(audit.created_at, true)}</td><td>{audit.user_nom}</td><td>{audit.module}</td><td>{audit.field_name || '-'}</td><td>{audit.new_value || '-'}</td></tr>)}</tbody></table></div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Rôles détaillés / permissions par action</h2></div>
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-white"><tr><th className="px-4 py-3 text-left">Rôle</th><th className="px-4 py-3 text-left">Permissions actives</th></tr></thead><tbody className="divide-y divide-gray-100">{ROLES.map((role) => <tr key={role.value}><td className="px-4 py-3 font-semibold">{role.label}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-2">{(permissionsMatrix[role.value] || []).map((permission) => <span key={permission} className="badge badge-gray">{PERMISSIONS.find((p) => p.key === permission)?.label || permission}</span>)}</div></td></tr>)}</tbody></table></div>
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-gray-100 bg-gray-50 p-4"><h2 className="font-semibold text-gray-900">Sauvegarde / restauration</h2></div>
          <div className="divide-y divide-gray-100">{backups.length === 0 ? <p className="p-4 text-sm text-gray-500">Aucune sauvegarde disponible.</p> : backups.slice(0, 8).map((backup) => <div key={backup.path} className="flex items-center justify-between gap-4 p-4"><div className="min-w-0"><p className="truncate text-sm font-medium text-gray-900">{backup.filename}</p><p className="text-xs text-gray-500">{backup.path}</p></div><button disabled={saving} className="btn-secondary btn-sm" onClick={() => restoreBackup(backup.filename)}><RotateCcw size={14} /> Restaurer</button></div>)}</div>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="mb-3 font-semibold text-gray-900">Mot de passe chiffré</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Info label="Comptes hashés" value={passwordStatus?.hashed_users || 0} />
          <Info label="Comptes anciens" value={passwordStatus?.plain_users || 0} />
          <Info label="Admin hashé" value={passwordStatus?.admin_password_hashed ? 'Oui' : 'Non'} />
        </div>
        <p className="mt-3 text-sm text-gray-500">{passwordStatus?.message}</p>
      </div>
    </div>
  );
}

function Kpi({ title, value, icon }) {
  return <div className="card p-4"><div className="flex items-center justify-between"><div><p className="text-sm text-gray-500">{title}</p><p className="mt-1 text-2xl font-bold text-gray-900">{value}</p></div><div className="rounded-xl bg-primary-50 p-2 text-primary-700">{icon}</div></div></div>;
}

function Info({ label, value }) {
  return <div className="rounded-xl bg-gray-50 p-4"><p className="text-sm text-gray-500">{label}</p><p className="mt-1 font-semibold text-gray-900">{value}</p></div>;
}
