import { Link } from 'react-router-dom';

export default function ActionBar({ title, subtitle, actions = [] }) {
  return (
    <div className="enterprise-actionbar">
      <div className="min-w-0">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 truncate">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions.map((action) => (
          action.to ? (
            <Link key={action.label} to={action.to} className={action.primary ? 'btn-primary' : 'btn-secondary'}>
              {action.label}
            </Link>
          ) : (
            <button
              key={action.label}
              type={action.type || 'button'}
              onClick={action.onClick}
              className={action.primary ? 'btn-primary' : 'btn-secondary'}
            >
              {action.label}
            </button>
          )
        ))}
      </div>
    </div>
  );
}
