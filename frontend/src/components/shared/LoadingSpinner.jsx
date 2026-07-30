import { Loader2 } from 'lucide-react';

/**
 * Loading spinner component
 */
export default function LoadingSpinner({ size = 'md', text = 'Chargement...' }) {
  const sizes = {
    sm: { icon: 16, text: 'text-xs' },
    md: { icon: 24, text: 'text-sm' },
    lg: { icon: 36, text: 'text-base' },
  };

  const s = sizes[size] || sizes.md;

  return (
    <div className="flex flex-col items-center justify-center py-12">
      <Loader2 size={s.icon} className="animate-spin text-accent-500 mb-3" />
      {text && <p className={`${s.text} text-gray-500`}>{text}</p>}
    </div>
  );
}
