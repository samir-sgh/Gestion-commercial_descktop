export default function BrandLogo({ compact = false, className = '' }) {
  return (
    <div className={`inline-flex items-center ${className}`}>
      <img
        src={compact ? '/omnigest-app-icon.svg' : '/omnigest-logo.svg'}
        alt="OmniGest"
        className={compact
          ? 'h-12 w-12 shrink-0 rounded-2xl object-contain'
          : 'h-12 w-auto max-w-[220px] shrink-0 object-contain'
        }
      />
    </div>
  );
}
