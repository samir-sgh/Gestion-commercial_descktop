import { useEffect, useState } from 'react';
import { ArrowLeft, Save, PanelRightOpen, Layers3, Printer, Move } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import useSettingsStore from '../store/settingsStore';
import parametresApi from '../api/parametres';
import { PRINT_LAYOUTS, normalizePrintBlocks } from '../utils/printTemplates';
import PrintTemplatePreview from '../components/print/PrintTemplatePreview';

const DOCS = [
  { id: 'facture', label: 'Facture', title: 'FACTURE' },
  { id: 'devis', label: 'Devis', title: 'DEVIS' },
  { id: 'bc', label: 'Bon de commande', title: 'BON DE COMMANDE' },
  { id: 'br', label: 'Bon de réception', title: 'BON DE RÉCEPTION' },
];

const BLOCKS = [
  { key: 'company', label: 'Société' },
  { key: 'client', label: 'Client / fournisseur' },
  { key: 'meta', label: 'Références' },
  { key: 'notes', label: 'Notes' },
  { key: 'table', label: 'Tableau' },
  { key: 'totals', label: 'Totaux' },
  { key: 'bank', label: 'Banque' },
  { key: 'footer', label: 'Pied de page' },
];

export default function PrintDesignerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [saving, setSaving] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState(searchParams.get('doc') || 'facture');

  const { general: generalParams, updateGeneral: setGeneralParams } = useSettingsStore();

  useEffect(() => {
    const doc = searchParams.get('doc');
    if (doc && ['facture', 'devis', 'bc', 'br'].includes(doc)) {
      setSelectedDoc(doc);
    }
  }, [searchParams]);

  useEffect(() => {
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
      toast.success('Paramètres enregistrés avec succès.');
    } catch (error) {
      toast.error(error?.message || error?.toString?.() || 'Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  const doc = DOCS.find((item) => item.id === selectedDoc) || DOCS[0];
  const templateKey = `print_template_${doc.id}`;
  const blocksKey = `print_blocks_${doc.id}`;
  const blocks = normalizePrintBlocks(generalParams[blocksKey]);
  const layout = generalParams[templateKey] || 'standard';

  return (
    <div className="space-y-6 pb-6">
      <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => navigate('/parametres')} className="rounded-2xl border border-slate-200 bg-white p-3 text-slate-700 hover:bg-slate-50">
            <ArrowLeft size={18} />
          </button>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.35em] text-primary-600">Éditeur d'impression</p>
            <h1 className="mt-2 text-2xl font-black text-slate-900">Designer d'impression</h1>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[280px_minmax(0,1fr)_340px]">
        <aside className="overflow-hidden rounded-[2rem] border border-slate-200 bg-slate-950 text-white shadow-[0_18px_50px_rgba(15,23,42,0.18)]">
          <div className="border-b border-white/10 px-5 py-4">
            <p className="text-xs font-bold uppercase tracking-[0.35em] text-cyan-200">Canva layouts</p>
            <h2 className="mt-2 text-lg font-bold">Modèles</h2>
            <p className="mt-1 text-xs text-slate-300">Clique pour changer le style.</p>
          </div>

          <div className="space-y-3 p-4">
            {PRINT_LAYOUTS.map((item) => {
              const active = layout === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setGeneralParams({ ...generalParams, [templateKey]: item })}
                  className={`w-full overflow-hidden rounded-2xl border text-left transition-all ${active ? 'border-cyan-300 bg-white/10 ring-1 ring-cyan-300' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                >
                  <div className="border-b border-white/10 px-4 py-3">
                    <p className="text-sm font-semibold capitalize">{item}</p>
                    <p className="text-[11px] text-slate-300">{item === 'standard' ? 'Classique' : item === 'compact' ? 'Serré' : 'Premium'}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-slate-900/30 p-3">
                    <span className="h-12 rounded bg-white/20" />
                    <span className="h-12 rounded bg-white/10" />
                    <span className="h-12 rounded bg-white/5" />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-white/10 p-4">
            <div className="rounded-2xl bg-white/5 p-4">
              <p className="text-sm font-semibold">Document actif</p>
              <p className="mt-1 text-xs text-slate-300">{doc.label}</p>
            </div>
          </div>
        </aside>

        <main className="min-w-0 rounded-[2rem] border border-slate-200 bg-slate-100 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
            <div>
              <p className="text-sm font-semibold text-slate-900">Aperçu en direct</p>
              <p className="text-xs text-slate-500">Déplace le logo en cliquant sur LEFT / CENTER / RIGHT.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
              <span className="rounded-full bg-slate-100 px-3 py-1">{layout}</span>
              <span className="rounded-full bg-slate-100 px-3 py-1">{doc.title}</span>
            </div>
          </div>

          <div className="flex min-h-[calc(100vh-260px)] items-center justify-center rounded-[1.75rem] bg-slate-200/70 p-6">
            <div className="w-full max-w-[980px]">
              <PrintTemplatePreview
                layout={layout}
                logoPosition={generalParams.print_logo_position || 'left'}
                onLogoPositionChange={(position) => setGeneralParams({ ...generalParams, print_logo_position: position })}
                blocks={blocks}
                title={doc.title}
                companyName={generalParams.nom_entreprise}
              />
            </div>
          </div>
        </main>

        <aside className="space-y-4 rounded-[2rem] border border-slate-200 bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-primary-600">Propriétés</p>
            <h2 className="mt-2 text-lg font-bold text-slate-900">Réglages</h2>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <label className="label">Position logo</label>
              <select className="input h-12" value={generalParams.print_logo_position || 'left'} onChange={(event) => setGeneralParams({ ...generalParams, print_logo_position: event.target.value })}>
                <option value="left">Gauche</option>
                <option value="center">Centre</option>
                <option value="right">Droite</option>
              </select>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Blocs affichés</p>
                  <p className="text-xs text-slate-500">Masque ou affiche des sections.</p>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600">{Object.entries(blocks).filter(([, value]) => value !== false).length} actifs</span>
              </div>

              <div className="mt-4 space-y-2">
                {BLOCKS.map((block) => {
                  const checked = blocks[block.key] !== false;
                  return (
                    <button
                      key={block.key}
                      type="button"
                      onClick={() => {
                        const next = normalizePrintBlocks(generalParams[blocksKey]);
                        setGeneralParams({
                          ...generalParams,
                          [blocksKey]: { ...next, [block.key]: !checked },
                        });
                      }}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-3 text-left transition-colors ${checked ? 'border-primary-200 bg-primary-50 text-primary-800' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}`}
                    >
                      <div>
                        <p className="text-sm font-semibold">{block.label}</p>
                        <p className="text-[11px]">Visible à l'impression</p>
                      </div>
                      <span className={`h-5 w-9 rounded-full p-0.5 transition-colors ${checked ? 'bg-primary-600' : 'bg-slate-300'}`}>
                        <span className={`block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="label">Note d'en-tête</label>
              <input type="text" className="input h-12" value={generalParams.print_header_note || ''} onChange={(event) => setGeneralParams({ ...generalParams, print_header_note: event.target.value })} placeholder="Ex: TVA non applicable selon le statut de la société" />
            </div>

            <div className="space-y-1">
              <label className="label">Banque</label>
              <input type="text" className="input h-12" value={generalParams.bank_name || ''} onChange={(event) => setGeneralParams({ ...generalParams, bank_name: event.target.value })} placeholder="Nom de la banque" />
            </div>
            <div className="space-y-1">
              <label className="label">IBAN</label>
              <input type="text" className="input h-12" value={generalParams.bank_iban || ''} onChange={(event) => setGeneralParams({ ...generalParams, bank_iban: event.target.value })} placeholder="IBAN" />
            </div>
            <div className="space-y-1">
              <label className="label">SWIFT / BIC</label>
              <input type="text" className="input h-12" value={generalParams.bank_swift || ''} onChange={(event) => setGeneralParams({ ...generalParams, bank_swift: event.target.value })} placeholder="SWIFT / BIC" />
            </div>
            <div className="space-y-1">
              <label className="label">Pied de page</label>
              <textarea className="input min-h-[120px]" rows={4} value={generalParams.print_footer || ''} onChange={(event) => setGeneralParams({ ...generalParams, print_footer: event.target.value })} />
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={handleSave} disabled={saving} className="flex-1 rounded-2xl bg-primary-600 px-4 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-70">
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
            <button type="button" onClick={() => navigate('/parametres')} className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Retour
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

function mapPrintLayout(value, fallback = 'standard') {
  if (['standard', 'compact', 'premium'].includes(value)) return value;
  if (value === 'moderne') return 'premium';
  if (value === 'classique') return 'standard';
  return fallback;
}
