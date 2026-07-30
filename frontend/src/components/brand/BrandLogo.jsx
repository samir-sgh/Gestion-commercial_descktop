export default function BrandLogo({ compact = false, className = '' }) {
  return (
    <div className={`inline-flex items-center ${className}`}>
      <img
        src={compact ? '/omnigest-app-icon.svg' : '/omnigest-logo.svg'}
        alt="OmniGest"
        className={compact
          ? 'h-11 w-11 shrink-0 rounded-2xl bg-white object-contain shadow-sm ring-1 ring-slate-200 dark:bg-slate-950 dark:ring-slate-800'
          : 'h-11 w-auto max-w-[260px] shrink-0 object-contain'
        }
      />
    </div>
  );
}
