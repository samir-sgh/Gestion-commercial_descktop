import { useEffect, useState } from 'react';
import { Save, Lock, Bell, User, Building, Palette, Database, Loader2, Shield, Printer } from 'lucide-react';
import { open } from '@tauri-apps/plugin-dialog';
import useAuthStore from '../store/authStore';
import useSettingsStore from '../store/settingsStore';
import { PRINT_LAYOUTS, normalizePrintBlocks } from '../utils/printTemplates';
import parametresApi from '../api/parametres';
import permissionsApi from '../api/permissions';
import { PERMISSION_GROUPS, PERMISSIONS, ROLES } from '../constants/permissions';
import toast from 'react-hot-toast';
import PrintTemplatePreview from '../components/print/PrintTemplatePreview';

export default function ParametresPage() {
  const { user, changePassword, refreshPermissions } = useAuthStore();
  const [activeTab, setActiveTab] = useState('general');
  const [saving, setSaving] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);
  const [backups, setBackups] = useState([]);
  const [permissionsMatrix, setPermissionsMatrix] = useState({});
  const [permissionsLoading, setPermissionsLoading] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [printDocPreview, setPrintDocPreview] = useState('facture');

  const { 
      general: generalParams, updateGeneral: setGeneralParams,
      apparence: apparenceParams, updateApparence: setApparenceParams,
      notif: notifParams, updateNotif: setNotifParams,
      securite: securiteParams, updateSecurite: setSecuriteParams,
      sauvegarde: sauvegardeParams, updateSauvegarde: setSauvegardeParams
  } = useSettingsStore();

  useEffect(() => {
    loadBackups();
    loadPermissionsMatrix();
    loadCompanySettings();
  }, []);

  const loadCompanySettings = async () => {
    try {
      const res = await parametresApi.getCompanySettings();
      const values = res?.data || {};
      setGeneralParams({
        nom_entreprise: values.company_name || generalParams.nom_entreprise,
        logo: values.company_logo || '',
        ice: values.company_ice || '',
        rc: values.company_rc || '',
        identifiant_fiscal: values.company_if || '',
        patente: values.company_patente || '',
        adresse: values.company_address || generalParams.adresse,
        telephone: values.company_phone || generalParams.telephone,
        email_contact: values.company_email || generalParams.email_contact,
        devise: values.currency || generalParams.devise,
        tva_default: values.default_tva || generalParams.tva_default,
        numbering_facture_prefix: values.numbering_facture_prefix || 'FAC',
        numbering_facture_next: values.numbering_facture_next || '1',
        numbering_devis_prefix: values.numbering_devis_prefix || 'DEV',
        numbering_devis_next: values.numbering_devis_next || '1',
        numbering_bc_prefix: values.numbering_bc_prefix || 'BC',
        numbering_bc_next: values.numbering_bc_next || '1',
        numbering_br_prefix: values.numbering_br_prefix || 'BR',
        numbering_br_next: values.numbering_br_next || '1',
        bank_name: values.bank_name || '',
        bank_iban: values.bank_iban || '',
        bank_swift: values.bank_swift || '',
        print_header_note: values.print_header_note || '',
        print_logo_position: values.print_logo_position || 'left',
        print_template_facture: mapPrintLayout(values.print_template_facture),
        print_template_devis: mapPrintLayout(values.print_template_devis),
        print_template_ticket: mapPrintLayout(values.print_template_ticket, 'compact'),
        print_blocks_facture: normalizePrintBlocks(values.print_blocks_facture),
        print_blocks_devis: normalizePrintBlocks(values.print_blocks_devis),
        print_blocks_bc: normalizePrintBlocks(values.print_blocks_bc),
        print_blocks_br: normalizePrintBlocks(values.print_blocks_br),
        print_footer: values.print_footer || 'Merci pour votre confiance',
      });
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors du chargement des paramètres entreprise');
    }
  };

  const loadPermissionsMatrix = async () => {
    try {
      setPermissionsLoading(true);
      const res = await permissionsApi.getMatrix();
      setPermissionsMatrix(res?.data || {});
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors du chargement des permissions');
    } finally {
      setPermissionsLoading(false);
    }
  };

  const togglePermission = (role, permission) => {
    setPermissionsMatrix((prev) => {
      const current = prev[role] || [];
      const next = current.includes(permission)
        ? current.filter((item) => item !== permission)
        : [...current, permission];

      return { ...prev, [role]: next };
    });
  };

  const savePermissions = async () => {
    setPermissionsLoading(true);
    try {
      await Promise.all(
        ROLES.map((role) => permissionsApi.updateRolePermissions(role.value, permissionsMatrix[role.value] || []))
      );
      await refreshPermissions();
      toast.success('Permissions mises à jour');
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors de la sauvegarde des permissions');
    } finally {
      setPermissionsLoading(false);
    }
  };

  const loadBackups = async () => {
    try {
      const res = await parametresApi.listBackups();
      setBackups(res?.data || []);
    } catch (error) {
      setBackups([]);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await parametresApi.saveCompanySettings({
        company_name: generalParams.nom_entreprise || '',
        company_logo: generalParams.logo || '',
        company_ice: generalParams.ice || '',
        company_rc: generalParams.rc || '',
        company_if: generalParams.identifiant_fiscal || '',
        company_patente: generalParams.patente || '',
        company_address: generalParams.adresse || '',
        company_phone: generalParams.telephone || '',
        company_email: generalParams.email_contact || '',
        currency: generalParams.devise || 'MAD',
        default_tva: String(generalParams.tva_default || '20'),
        numbering_facture_prefix: generalParams.numbering_facture_prefix || 'FAC',
        numbering_facture_next: String(generalParams.numbering_facture_next || '1'),
        numbering_devis_prefix: generalParams.numbering_devis_prefix || 'DEV',
        numbering_devis_next: String(generalParams.numbering_devis_next || '1'),
        numbering_bc_prefix: generalParams.numbering_bc_prefix || 'BC',
        numbering_bc_next: String(generalParams.numbering_bc_next || '1'),
        numbering_br_prefix: generalParams.numbering_br_prefix || 'BR',
        numbering_br_next: String(generalParams.numbering_br_next || '1'),
        bank_name: generalParams.bank_name || '',
        bank_iban: generalParams.bank_iban || '',
        bank_swift: generalParams.bank_swift || '',
        print_header_note: generalParams.print_header_note || '',
        print_logo_position: generalParams.print_logo_position || 'left',
        print_template_facture: mapPrintLayout(generalParams.print_template_facture),
        print_template_devis: mapPrintLayout(generalParams.print_template_devis),
        print_template_ticket: mapPrintLayout(generalParams.print_template_ticket, 'compact'),
        print_blocks_facture: JSON.stringify(normalizePrintBlocks(generalParams.print_blocks_facture)),
        print_blocks_devis: JSON.stringify(normalizePrintBlocks(generalParams.print_blocks_devis)),
        print_blocks_bc: JSON.stringify(normalizePrintBlocks(generalParams.print_blocks_bc)),
        print_blocks_br: JSON.stringify(normalizePrintBlocks(generalParams.print_blocks_br)),
        print_footer: generalParams.print_footer || '',
      });
      window.dispatchEvent(new Event('settings-updated'));
      toast.success("Paramètres enregistrés avec succès.");
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBackup = async () => {
    setBackupLoading(true);
    try {
      const res = await parametresApi.createBackup();
      toast.success(`Sauvegarde créée: ${res?.data?.filename || 'backup'}`);
      await loadBackups();
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors de la sauvegarde');
    } finally {
      setBackupLoading(false);
    }
  };

  const handleImportLogo = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'svg'] }],
      });

      if (typeof selected === 'string' && selected.trim()) {
        setGeneralParams({ ...generalParams, logo: selected });
        toast.success('Logo importé');
      }
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors de l’import du logo');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();

    if (passwordForm.next.length < 6) {
      return toast.error('Le nouveau mot de passe doit contenir au moins 6 caractères');
    }

    if (passwordForm.next !== passwordForm.confirm) {
      return toast.error('Les deux mots de passe ne correspondent pas');
    }

    setSaving(true);
    try {
      await changePassword(passwordForm.current, passwordForm.next);
      setPasswordForm({ current: '', next: '', confirm: '' });
      setShowPasswordForm(false);
      toast.success('Mot de passe mis à jour');
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors du changement de mot de passe');
    } finally {
      setSaving(false);
    }
  };

  const formatBackupSize = (bytes = 0) => {
    const size = Number(bytes || 0);
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
  };

  const formatBackupDate = (timestamp) => {
    if (!timestamp) return '—';
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(Number(timestamp) * 1000));
  };

  const tabs = [
      { id: 'general', label: 'Général', icon: Building },
      { id: 'impression', label: 'Impression', icon: Printer },
      { id: 'apparence', label: 'Apparence', icon: Palette },
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'securite', label: 'Sécurité', icon: Lock },
      { id: 'permissions', label: 'Permissions', icon: Shield },
      { id: 'sauvegarde', label: 'Sauvegarde', icon: Database },
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      <div className="flex items-center justify-between">
          <div>
              <h1 className="text-2xl font-bold text-gray-900">Paramètres système</h1>
              <p className="text-gray-500 text-sm mt-1">Configurez les options générales de votre plateforme de gestion.</p>
          </div>
          <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
              <Save size={18} /> {saving ? 'Enregistrement...' : 'Enregistrer'}
          </button>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Navigation latérale */}
        <aside className="w-full md:w-64 shrink-0">
           <nav className="flex flex-col gap-1">
             {tabs.map((tab) => (
                 <button 
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                        activeTab === tab.id 
                        ? 'bg-primary-50 text-primary-700' 
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    }`}
                 >
                     <tab.icon size={18} className={activeTab === tab.id ? 'text-primary-600' : 'text-gray-400'} />
                     {tab.label}
                 </button>
             ))}
           </nav>
        </aside>

        {/* Zone de contenu */}
        <div className="flex-1">
            {activeTab === 'general' && (
                <div className="card space-y-6 p-6 animate-fade-in">
                    <div className="border-b border-gray-100 pb-4">
                        <h2 className="text-xl font-semibold text-gray-900">Information sur l'entreprise</h2>
                        <p className="text-sm text-gray-500">Ces informations apparaîtront sur vos factures et devis.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-1">
                            <label className="label">Nom de l'entreprise</label>
                            <input type="text" className="input" value={generalParams.nom_entreprise} onChange={e => setGeneralParams({...generalParams, nom_entreprise: e.target.value})} />
                        </div>
                        <div className="space-y-1">
                            <label className="label">Logo</label>
                            <div className="flex gap-2">
                                <input type="text" className="input" value={generalParams.logo || ''} onChange={e => setGeneralParams({...generalParams, logo: e.target.value})} placeholder="Chemin ou URL du logo" />
                                <button type="button" className="btn-secondary whitespace-nowrap" onClick={handleImportLogo}>Importer</button>
                            </div>
                            {generalParams.logo && <p className="text-xs text-gray-500 truncate">Logo: {generalParams.logo}</p>}
                        </div>
                        <div className="space-y-1">
                            <label className="label">Email de contact</label>
                            <input type="email" className="input" value={generalParams.email_contact} onChange={e => setGeneralParams({...generalParams, email_contact: e.target.value})} />
                        </div>
                        <div className="space-y-1">
                            <label className="label">Téléphone</label>
                            <input type="text" className="input" value={generalParams.telephone} onChange={e => setGeneralParams({...generalParams, telephone: e.target.value})} />
                        </div>
                        <div className="space-y-1 md:col-span-2">
                            <label className="label">Adresse complète</label>
                            <textarea rows={3} className="input" value={generalParams.adresse} onChange={e => setGeneralParams({...generalParams, adresse: e.target.value})} />
                        </div>
                        <div className="space-y-1">
                            <label className="label">ICE</label>
                            <input type="text" className="input" value={generalParams.ice || ''} onChange={e => setGeneralParams({...generalParams, ice: e.target.value})} />
                        </div>
                        <div className="space-y-1">
                            <label className="label">RC</label>
                            <input type="text" className="input" value={generalParams.rc || ''} onChange={e => setGeneralParams({...generalParams, rc: e.target.value})} />
                        </div>
                        <div className="space-y-1">
                            <label className="label">Identifiant fiscal</label>
                            <input type="text" className="input" value={generalParams.identifiant_fiscal || ''} onChange={e => setGeneralParams({...generalParams, identifiant_fiscal: e.target.value})} />
                        </div>
                        <div className="space-y-1">
                            <label className="label">Patente</label>
                            <input type="text" className="input" value={generalParams.patente || ''} onChange={e => setGeneralParams({...generalParams, patente: e.target.value})} />
                        </div>
                    </div>

                    <div className="border-b border-gray-100 pb-4 pt-6">
                        <h2 className="text-xl font-semibold text-gray-900">Préférences régionales & financières</h2>
                    </div>

                     <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-1">
                            <label className="label">Devise par défaut</label>
                            <select className="input" value={generalParams.devise} onChange={e => setGeneralParams({...generalParams, devise: e.target.value})}>
                                <option value="MAD">Dirham Marocain (MAD)</option>
                                <option value="EUR">Euro (€)</option>
                                <option value="USD">Dollar Américain ($)</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="label">Taux TVA par défaut (%)</label>
                            <select className="input" value={generalParams.tva_default} onChange={e => setGeneralParams({...generalParams, tva_default: e.target.value})}>
                                <option value="20">20%</option>
                                <option value="14">14%</option>
                                <option value="10">10%</option>
                                <option value="7">7%</option>
                                <option value="0">0%</option>
                            </select>
                        </div>
                     </div>

                    <div className="border-b border-gray-100 pb-4 pt-6">
                        <h2 className="text-xl font-semibold text-gray-900">Numérotation personnalisée</h2>
                        <p className="text-sm text-gray-500">Préfixes et prochains numéros utilisés comme base de configuration.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <NumberingFields label="Factures" prefixKey="numbering_facture_prefix" nextKey="numbering_facture_next" generalParams={generalParams} setGeneralParams={setGeneralParams} />
                        <NumberingFields label="Devis" prefixKey="numbering_devis_prefix" nextKey="numbering_devis_next" generalParams={generalParams} setGeneralParams={setGeneralParams} />
                        <NumberingFields label="Bons commande" prefixKey="numbering_bc_prefix" nextKey="numbering_bc_next" generalParams={generalParams} setGeneralParams={setGeneralParams} />
                        <NumberingFields label="Réceptions" prefixKey="numbering_br_prefix" nextKey="numbering_br_next" generalParams={generalParams} setGeneralParams={setGeneralParams} />
                    </div>

                 </div>
             )}

            {activeTab === 'impression' && (
                <div className="space-y-6 animate-fade-in">
                    <div className="rounded-3xl border border-primary-100 bg-gradient-to-br from-primary-50 via-white to-accent-50 p-6 shadow-sm">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                            <div className="max-w-2xl">
                                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary-600">Éditeur d’impression</p>
                                <h2 className="mt-2 text-2xl font-bold text-gray-900">Personnalisez vos documents</h2>
                                <p className="mt-2 text-sm text-gray-600">Choisissez un modèle, déplacez le logo et masquez les blocs que vous ne voulez pas imprimer pour chaque type de document.</p>
                            </div>
                            <div className="flex gap-2">
                                {['facture', 'devis', 'bc', 'br'].map((doc) => (
                                  <button
                                    key={doc}
                                    type="button"
                                    onClick={() => setPrintDocPreview(doc)}
                                    className={`rounded-2xl border px-4 py-2 text-sm font-medium transition-colors ${printDocPreview === doc ? 'border-primary-200 bg-primary-600 text-white shadow-sm' : 'border-white/70 bg-white text-gray-700 hover:bg-gray-50'}`}
                                  >
                                    {doc === 'facture' ? 'Facture' : doc === 'devis' ? 'Devis' : doc === 'bc' ? 'Commande' : 'Réception'}
                                  </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                        <PrintTemplatePreview
                          layout={generalParams[`print_template_${printDocPreview}`] || 'standard'}
                          logoPosition={generalParams.print_logo_position || 'left'}
                          onLogoPositionChange={(position) => setGeneralParams({ ...generalParams, print_logo_position: position })}
                          blocks={normalizePrintBlocks(generalParams[`print_blocks_${printDocPreview}`])}
                          title={printDocPreview === 'facture' ? 'FACTURE' : printDocPreview === 'devis' ? 'DEVIS' : printDocPreview === 'bc' ? 'BON DE COMMANDE' : 'BON DE RÉCEPTION'}
                          companyName={generalParams.nom_entreprise}
                        />

                        <div className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <div className="space-y-1 md:col-span-2">
                                    <label className="label">Modèle du document</label>
                                    <select className="input h-12" value={generalParams[`print_template_${printDocPreview}`] || 'standard'} onChange={(event) => setGeneralParams({ ...generalParams, [`print_template_${printDocPreview}`]: event.target.value })}>
                                        {PRINT_LAYOUTS.map((layout) => (
                                          <option key={layout} value={layout}>{layout.charAt(0).toUpperCase() + layout.slice(1)}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="label">Position logo</label>
                                    <select className="input h-12" value={generalParams.print_logo_position || 'left'} onChange={(event) => setGeneralParams({ ...generalParams, print_logo_position: event.target.value })}>
                                        <option value="left">Gauche</option>
                                        <option value="center">Centre</option>
                                        <option value="right">Droite</option>
                                    </select>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">Blocs visibles</h3>
                                        <p className="text-xs text-gray-500">Activez ou masquez chaque partie du document.</p>
                                    </div>
                                    <span className="badge bg-white text-slate-600 border border-slate-200">{printDocPreview.toUpperCase()}</span>
                                </div>

                                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    {[
                                      { key: 'company', label: 'Bloc société' },
                                      { key: 'client', label: 'Client / fournisseur' },
                                      { key: 'meta', label: 'Références' },
                                      { key: 'notes', label: 'Notes' },
                                      { key: 'table', label: 'Tableau des lignes' },
                                      { key: 'totals', label: 'Totaux' },
                                      { key: 'bank', label: 'Détails bancaires' },
                                      { key: 'footer', label: 'Pied de page' },
                                    ].map((block) => (
                                      <ToggleBlock
                                        key={block.key}
                                        label={block.label}
                                        desc="Afficher à l’impression"
                                        checked={normalizePrintBlocks(generalParams[`print_blocks_${printDocPreview}`])[block.key] !== false}
                                        onChange={(value) => {
                                          const next = normalizePrintBlocks(generalParams[`print_blocks_${printDocPreview}`]);
                                          setGeneralParams({
                                            ...generalParams,
                                            [`print_blocks_${printDocPreview}`]: { ...next, [block.key]: value },
                                          });
                                        }}
                                      />
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div className="space-y-1 md:col-span-2">
                                    <label className="label">Note d’en-tête</label>
                                    <input type="text" className="input h-12" value={generalParams.print_header_note || ''} onChange={e => setGeneralParams({...generalParams, print_header_note: e.target.value})} placeholder="Ex: TVA non applicable selon le statut de la société" />
                                </div>
                                <div className="space-y-1">
                                    <label className="label">Banque</label>
                                    <input type="text" className="input h-12" value={generalParams.bank_name || ''} onChange={e => setGeneralParams({...generalParams, bank_name: e.target.value})} placeholder="Nom de la banque" />
                                </div>
                                <div className="space-y-1">
                                    <label className="label">IBAN</label>
                                    <input type="text" className="input h-12" value={generalParams.bank_iban || ''} onChange={e => setGeneralParams({...generalParams, bank_iban: e.target.value})} placeholder="IBAN" />
                                </div>
                                <div className="space-y-1">
                                    <label className="label">SWIFT / BIC</label>
                                    <input type="text" className="input h-12" value={generalParams.bank_swift || ''} onChange={e => setGeneralParams({...generalParams, bank_swift: e.target.value})} placeholder="SWIFT / BIC" />
                                </div>
                                <div className="space-y-1">
                                    <label className="label">Pied de page</label>
                                    <textarea className="input h-12 min-h-[48px]" rows={2} value={generalParams.print_footer || ''} onChange={e => setGeneralParams({...generalParams, print_footer: e.target.value})} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'apparence' && (
                <div className="card space-y-6 p-6 animate-fade-in">
                    <div className="border-b border-gray-100 pb-4">
                        <h2 className="text-xl font-semibold text-gray-900">Apparence et affichage</h2>
                        <p className="text-sm text-gray-500">Personnalisez l'interface selon vos préférences.</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-1">
                            <label className="label">Thème de l'application</label>
                            <select className="input" value={apparenceParams.theme} onChange={e => setApparenceParams({...apparenceParams, theme: e.target.value})}>
                                <option value="light">Clair</option>
                                <option value="dark">Sombre</option>
                                <option value="system">Système</option>
                            </select>
                        </div>
                        <div className="flex items-center justify-between mt-4 md:mt-6 p-4 border border-gray-100 rounded-xl bg-gray-50/50">
                            <div>
                                <p className="font-medium text-gray-900">Mode Compact</p>
                                <p className="text-xs text-gray-500">Réduire l'espacement dans les tableaux.</p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input type="checkbox" className="sr-only peer" checked={apparenceParams.compact_mode} onChange={e => setApparenceParams({...apparenceParams, compact_mode: e.target.checked})} />
                                <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
                            </label>
                        </div>
                        <div className="space-y-1">
                            <label className="label">Format de date</label>
                            <select className="input" value={apparenceParams.format_date} onChange={e => setApparenceParams({...apparenceParams, format_date: e.target.value})}>
                                <option value="DD/MM/YYYY">JJ/MM/AAAA</option>
                                <option value="MM/DD/YYYY">MM/JJ/AAAA</option>
                                <option value="YYYY-MM-DD">AAAA-MM-JJ</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="label">Format de l'heure</label>
                            <select className="input" value={apparenceParams.format_heure} onChange={e => setApparenceParams({...apparenceParams, format_heure: e.target.value})}>
                                <option value="24h">24 Heures (14:30)</option>
                                <option value="12h">12 Heures (02:30 PM)</option>
                            </select>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'notifications' && (
                <div className="card space-y-6 p-6 animate-fade-in">
                    <div className="border-b border-gray-100 pb-4">
                        <h2 className="text-xl font-semibold text-gray-900">Préférences de notifications</h2>
                        <p className="text-sm text-gray-500">Gérez comment et quand vous souhaitez être alerté.</p>
                    </div>
                    <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-gray-100 rounded-xl">
                            <div>
                                <p className="font-medium text-gray-900">Notifications par Email</p>
                                <p className="text-sm text-gray-500">Recevez les alertes importantes sur l'email de l'entreprise.</p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer mt-3 sm:mt-0">
                                <input type="checkbox" className="sr-only peer" checked={notifParams.email_alertes} onChange={e => setNotifParams({...notifParams, email_alertes: e.target.checked})} />
                                <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
                            </label>
                        </div>
                        <div className="grid md:grid-cols-2 gap-4 pt-2">
                            <ToggleBlock label="Factures impayées" desc="Alerte lorsqu'une facture dépasse l'échéance" checked={notifParams.factures_impayees} onChange={v => setNotifParams({...notifParams, factures_impayees: v})} />
                            <ToggleBlock label="Devis acceptés" desc="Notification quand un client valide un devis" checked={notifParams.devis_acceptes} onChange={v => setNotifParams({...notifParams, devis_acceptes: v})} />
                            <ToggleBlock label="Alerte stock bas" desc="M'avertir quand un produit atteint son seuil minimum" checked={notifParams.stock_bas} onChange={v => setNotifParams({...notifParams, stock_bas: v})} />
                            <ToggleBlock label="Rapport hebdomadaire" desc="Recevoir un résumé des chiffres de la semaine" checked={notifParams.rapport_hebdomadaire} onChange={v => setNotifParams({...notifParams, rapport_hebdomadaire: v})} />
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'securite' && (
                <div className="card space-y-6 p-6 animate-fade-in">
                    <div className="border-b border-gray-100 pb-4">
                        <h2 className="text-xl font-semibold text-gray-900">Sécurité et accès</h2>
                        <p className="text-sm text-gray-500">Sécurisez l'accès à votre compte et à la plateforme.</p>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between p-5 border border-purple-100 bg-purple-50/30 rounded-xl">
                        <div>
                            <p className="font-semibold text-purple-900 flex items-center gap-2">Authentification à deux facteurs (2FA)</p>
                            <p className="text-sm text-purple-700/80 mt-1 max-w-lg">Ajoutez une couche de sécurité supplémentaire nécessitant un code de vérification en plus de votre mot de passe.</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer mt-3 sm:mt-0">
                            <input type="checkbox" className="sr-only peer" checked={securiteParams.two_factor} onChange={e => setSecuriteParams({...securiteParams, two_factor: e.target.checked})} />
                            <div className="w-11 h-6 bg-purple-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                        </label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                        <div className="p-4 bg-gray-50 border border-gray-100 rounded-xl flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-gray-500 border border-gray-200">
                                <User size={18} />
                            </div>
                            <div>
                                <p className="text-sm font-semibold text-gray-900">{user?.prenom} {user?.nom}</p>
                                <p className="text-xs text-gray-500">{user?.email} • {user?.role}</p>
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="label">Expiration de session</label>
                            <select className="input" value={securiteParams.session_timeout} onChange={e => setSecuriteParams({...securiteParams, session_timeout: e.target.value})}>
                                <option value="15">15 Minutes</option>
                                <option value="30">30 Minutes</option>
                                <option value="60">1 Heure</option>
                                <option value="240">4 Heures</option>
                                <option value="never">Seulement à la fermeture</option>
                            </select>
                            <p className="text-xs text-gray-500 pt-1">Déconnexion automatique après inactivité.</p>
                        </div>
                        <div className="md:col-span-2">
                            <button className="btn-secondary w-full sm:w-auto" onClick={() => setShowPasswordForm(!showPasswordForm)}>
                                Changer mon mot de passe
                            </button>
                        </div>
                    </div>

                    {showPasswordForm && (
                        <form onSubmit={handleChangePassword} className="border-t border-gray-100 pt-6 grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in">
                            <div>
                                <label className="label">Mot de passe actuel</label>
                                <input type="password" className="input" value={passwordForm.current} onChange={e => setPasswordForm({...passwordForm, current: e.target.value})} required />
                            </div>
                            <div>
                                <label className="label">Nouveau mot de passe</label>
                                <input type="password" className="input" value={passwordForm.next} onChange={e => setPasswordForm({...passwordForm, next: e.target.value})} required />
                            </div>
                            <div>
                                <label className="label">Confirmation</label>
                                <input type="password" className="input" value={passwordForm.confirm} onChange={e => setPasswordForm({...passwordForm, confirm: e.target.value})} required />
                            </div>
                            <div className="md:col-span-3 flex justify-end gap-2">
                                <button type="button" className="btn-secondary" onClick={() => setShowPasswordForm(false)}>Annuler</button>
                                <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Enregistrement...' : 'Valider'}</button>
                            </div>
                        </form>
                    )}
                </div>
            )}

            {activeTab === 'sauvegarde' && (
                <div className="card space-y-6 p-6 animate-fade-in">
                    <div className="border-b border-gray-100 pb-4">
                        <h2 className="text-xl font-semibold text-gray-900">Sauvegarde des données</h2>
                        <p className="text-sm text-gray-500">Gérez vos archives et les exports automatiques de la base de données.</p>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-gray-100 rounded-xl">
                        <div>
                            <div className="flex items-center gap-2">
                                <p className="font-medium text-gray-900">Sauvegarde automatique</p>
                                <span className="badge-primary">Recommandé</span>
                            </div>
                            <p className="text-sm text-gray-500 mt-0.5">La plateforme exportera automatiquement la base de données en arrière-plan.</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer mt-3 sm:mt-0">
                            <input type="checkbox" className="sr-only peer" checked={sauvegardeParams.auto_backup} onChange={e => setSauvegardeParams({...sauvegardeParams, auto_backup: e.target.checked})} />
                            <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
                        </label>
                    </div>

                    {sauvegardeParams.auto_backup && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 animate-fade-in">
                            <div className="space-y-1">
                                <label className="label">Fréquence des sauvegardes</label>
                                <select className="input" value={sauvegardeParams.frequence} onChange={e => setSauvegardeParams({...sauvegardeParams, frequence: e.target.value})}>
                                    <option value="daily">Quotidienne (Chaque nuit)</option>
                                    <option value="weekly">Hebdomadaire (Dimanche soir)</option>
                                    <option value="monthly">Mensuelle (1er du mois)</option>
                                </select>
                            </div>
                        </div>
                    )}
                    
                    <div className="pt-6 border-t border-gray-100">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-semibold text-gray-800">Sauvegardes disponibles</h3>
                            <button className="btn-primary btn-sm flex items-center gap-2" onClick={handleCreateBackup} disabled={backupLoading}>
                                {backupLoading ? <Loader2 size={14} className="animate-spin" /> : <Database size={14} />}
                                Sauvegarder maintenant
                            </button>
                        </div>

                        {backups.length === 0 ? (
                            <div className="bg-gray-50 p-6 rounded-xl border border-gray-100 text-center text-sm text-gray-500">
                                Aucune sauvegarde trouvée. Lancez une première sauvegarde maintenant.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {backups.slice(0, 5).map((backup) => (
                                    <div key={backup.path} className="flex items-center justify-between bg-gray-50 p-4 rounded-xl border border-gray-100 gap-4">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Database className="text-gray-400 shrink-0" size={24} />
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-gray-900 truncate">{backup.filename}</p>
                                                <p className="text-xs text-gray-500">{formatBackupSize(backup.size_bytes)} • {formatBackupDate(backup.modified)}</p>
                                                <p className="text-[11px] text-gray-400 truncate max-w-lg">{backup.path}</p>
                                            </div>
                                        </div>
                                        <button className="btn-secondary btn-sm" onClick={() => {
                                            navigator.clipboard?.writeText(backup.path);
                                            toast.success('Chemin de sauvegarde copié');
                                        }}>
                                            Copier chemin
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {activeTab === 'permissions' && (
                <div className="card space-y-6 p-6 animate-fade-in">
                    <div className="border-b border-gray-100 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h2 className="text-xl font-semibold text-gray-900">Matrice des permissions</h2>
                            <p className="text-sm text-gray-500">Choisissez les modules et actions accessibles pour chaque rôle.</p>
                        </div>
                        <button className="btn-primary flex items-center gap-2" onClick={savePermissions} disabled={permissionsLoading}>
                            {permissionsLoading ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                            Enregistrer
                        </button>
                    </div>

                    <div className="space-y-5">
                        {ROLES.map((role) => {
                            const rolePermissions = permissionsMatrix[role.value] || [];
                            return (
                                <div key={role.value} className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
                                    <div className="flex flex-col gap-3 border-b border-gray-100 bg-gray-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div>
                                            <h3 className="font-semibold text-gray-900">{role.label}</h3>
                                            <p className="text-xs text-gray-500">{role.value} · {rolePermissions.length} permission(s)</p>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                className="btn-secondary btn-sm"
                                                onClick={() => setPermissionsMatrix((prev) => ({ ...prev, [role.value]: PERMISSIONS.map((permission) => permission.key) }))}
                                            >
                                                Tout activer
                                            </button>
                                            <button
                                                type="button"
                                                className="btn-secondary btn-sm"
                                                onClick={() => setPermissionsMatrix((prev) => ({ ...prev, [role.value]: [] }))}
                                            >
                                                Tout désactiver
                                            </button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 p-4 xl:grid-cols-2">
                                        {PERMISSION_GROUPS.map(({ group, permissions }) => (
                                            <div key={`${role.value}-${group}`} className="rounded-xl border border-gray-100 p-4">
                                                <h4 className="mb-3 text-sm font-semibold text-gray-800">{group}</h4>
                                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                    {permissions.map((permission) => {
                                                        const checked = rolePermissions.includes(permission.key);
                                                        return (
                                                            <button
                                                                key={permission.key}
                                                                type="button"
                                                                onClick={() => togglePermission(role.value, permission.key)}
                                                                className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors ${checked ? 'border-primary-200 bg-primary-50 text-primary-800' : 'border-gray-100 bg-gray-50 text-gray-600 hover:bg-gray-100'}`}
                                                                title={`${role.label} - ${permission.label}`}
                                                            >
                                                                <span className="text-sm font-medium">{permission.label}</span>
                                                                <span className={`h-5 w-9 rounded-full p-0.5 transition-colors ${checked ? 'bg-primary-600' : 'bg-gray-300'}`}>
                                                                    <span className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
                                                                </span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="rounded-xl bg-warning-50 border border-warning-100 p-4 text-sm text-warning-800">
                        Gardez au moins un administrateur avec accès à Paramètres et Utilisateurs pour éviter de bloquer la gestion du système.
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
}

function ToggleBlock({ label, desc, checked, onChange }) {
  return (
    <div className="flex items-start justify-between p-4 border border-gray-100 rounded-xl hover:bg-gray-50/50 transition-colors">
        <div className="pr-4">
            <p className="font-medium text-gray-900 text-sm">{label}</p>
            <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
        </div>
        <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
            <input type="checkbox" className="sr-only peer" checked={checked} onChange={e => onChange(e.target.checked)} />
            <div className="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-500"></div>
        </label>
    </div>
  );
}

function NumberingFields({ label, prefixKey, nextKey, generalParams, setGeneralParams }) {
  return (
    <div className="rounded-xl border border-gray-100 p-4 space-y-3">
      <h3 className="text-sm font-semibold text-gray-900">{label}</h3>
      <div className="space-y-1">
        <label className="label">Préfixe</label>
        <input className="input" value={generalParams[prefixKey] || ''} onChange={(event) => setGeneralParams({ ...generalParams, [prefixKey]: event.target.value })} />
      </div>
      <div className="space-y-1">
        <label className="label">Prochain n°</label>
        <input type="number" min="1" className="input" value={generalParams[nextKey] || '1'} onChange={(event) => setGeneralParams({ ...generalParams, [nextKey]: event.target.value })} />
      </div>
    </div>
  );
}

function PrintTemplateSelect({ label, field, generalParams, setGeneralParams }) {
  return (
    <div className="space-y-1">
      <label className="label">Modèle {label}</label>
      <select className="input" value={mapPrintLayout(generalParams[field])} onChange={(event) => setGeneralParams({ ...generalParams, [field]: event.target.value })}>
        <option value="standard">Standard</option>
        <option value="compact">Compact</option>
        <option value="premium">Premium</option>
      </select>
    </div>
  );
}

function mapPrintLayout(value, fallback = 'standard') {
  if (['standard', 'compact', 'premium'].includes(value)) return value;
  if (value === 'moderne') return 'premium';
  if (value === 'classique') return 'standard';
  return fallback;
}
