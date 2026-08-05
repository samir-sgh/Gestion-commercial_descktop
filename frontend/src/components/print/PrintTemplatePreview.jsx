import { GripVertical } from 'lucide-react';

const positions = ['left', 'center', 'right'];

export default function PrintTemplatePreview({
  layout = 'standard',
  logoPosition = 'left',
  onLogoPositionChange,
  blocks,
  title = 'FACTURE',
  companyName = 'Ma Société',
}) {
  const handleDrop = (position) => {
    onLogoPositionChange?.(position);
  };

  return (
    <div className={`rounded-3xl border border-slate-200 bg-white p-4 shadow-sm print-preview print-preview--${layout}`}>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-900">Aperçu en direct</p>
          <p className="text-xs text-slate-500">Glissez le logo sur une zone pour changer sa position.</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">{layout}</span>
      </div>

      <div className="mx-auto w-full max-w-[760px] rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <div className="grid grid-cols-3 gap-2">
          {positions.map((position) => (
            <button
              key={position}
              type="button"
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => handleDrop(position)}
              onClick={() => handleDrop(position)}
              className={`flex h-16 items-center justify-center rounded-2xl border border-dashed text-xs transition-colors ${logoPosition === position ? 'border-primary-400 bg-primary-50 text-primary-700' : 'border-slate-200 bg-white text-slate-500 hover:border-primary-300'}`}
            >
              {position.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-2xl bg-white p-5 shadow-sm">
          <div className={`mb-4 flex items-start gap-3 ${logoPosition === 'center' ? 'justify-center text-center' : logoPosition === 'right' ? 'justify-between' : ''}`}>
            <div className={`flex ${logoPosition === 'center' ? 'items-center' : 'items-start'} gap-3 ${logoPosition === 'right' ? 'order-2' : ''}`}>
              <div
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData('text/plain', 'logo');
                }}
                title="Glisser pour déplacer le logo"
                className="flex h-12 w-12 cursor-grab items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-accent-500 text-white shadow-md"
              >
                <GripVertical size={16} />
              </div>
              {blocks?.company !== false && (
                <div className="text-left">
                  <p className="text-sm font-semibold text-slate-900">{companyName}</p>
                  <p className="text-[11px] text-slate-500">Adresse, contacts et identifiants</p>
                </div>
              )}
            </div>
            <div className={`text-right ${logoPosition === 'right' ? 'order-1' : ''}`}>
              <p className="text-lg font-black tracking-tight text-slate-900">{title}</p>
              <p className="text-[11px] text-slate-500">Numéro, date et références</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11px] text-slate-600">
            <div className={`rounded-xl border p-3 ${blocks?.client === false ? 'border-dashed border-slate-200 text-slate-400 line-through' : 'border-slate-200 bg-slate-50'}`}>
              Client / fournisseur
            </div>
            <div className={`rounded-xl border p-3 ${blocks?.notes === false ? 'border-dashed border-slate-200 text-slate-400 line-through' : 'border-slate-200 bg-slate-50'}`}>
              Notes / instructions
            </div>
            <div className={`rounded-xl border p-3 ${blocks?.table === false ? 'border-dashed border-slate-200 text-slate-400 line-through' : 'border-slate-200 bg-slate-50'}`}>
              Tableau des lignes
            </div>
            <div className={`rounded-xl border p-3 ${blocks?.totals === false ? 'border-dashed border-slate-200 text-slate-400 line-through' : 'border-slate-200 bg-slate-50'}`}>
              Totaux et taxes
            </div>
            <div className={`rounded-xl border p-3 ${blocks?.bank === false ? 'border-dashed border-slate-200 text-slate-400 line-through' : 'border-slate-200 bg-slate-50'}`}>
              Banque / règlement
            </div>
            <div className={`rounded-xl border p-3 ${blocks?.footer === false ? 'border-dashed border-slate-200 text-slate-400 line-through' : 'border-slate-200 bg-slate-50'}`}>
              Pied de page
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
