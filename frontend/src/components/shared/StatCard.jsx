import { cn } from '../../lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

/**
 * StatCard — KPI card with icon, value, label, and optional trend
 */
export default function StatCard({
  icon: Icon,
  label,
  value,
  trend,
  trendLabel,
  color = 'accent',
  className,
}) {
  const colorMap = {
    accent: { bg: 'bg-accent-50', icon: 'text-accent-600', trend: 'text-accent-600' },
    success: { bg: 'bg-success-50', icon: 'text-success-600', trend: 'text-success-600' },
    warning: { bg: 'bg-warning-50', icon: 'text-warning-600', trend: 'text-warning-600' },
    danger: { bg: 'bg-danger-50', icon: 'text-danger-600', trend: 'text-danger-600' },
    primary: { bg: 'bg-primary-50', icon: 'text-primary-600', trend: 'text-primary-600' },
  };

  const colors = colorMap[color] || colorMap.accent;

  const TrendIcon = trend > 0 ? TrendingUp : trend < 0 ? TrendingDown : Minus;
  const trendColor = trend > 0 ? 'text-success-600' : trend < 0 ? 'text-danger-600' : 'text-gray-500';

  return (
    <div className={cn('card p-5 hover:shadow-card-hover transition-shadow duration-200', className)}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-500 mb-1">{label}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          {(trend !== undefined && trend !== null) && (
            <div className="flex items-center gap-1.5 mt-2">
              <TrendIcon size={14} className={trendColor} />
              <span className={cn('text-xs font-medium', trendColor)}>
                {trend > 0 ? '+' : ''}{trend}%
              </span>
              {trendLabel && (
                <span className="text-xs text-gray-400">{trendLabel}</span>
              )}
            </div>
          )}
        </div>
        <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center', colors.bg)}>
          {Icon && <Icon size={22} className={colors.icon} />}
        </div>
      </div>
    </div>
  );
}
