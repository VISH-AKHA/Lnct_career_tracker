import { Database } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Database,
  title,
  description,
  action,
  compact = false,
}) {
  return (
    <div
      className={`bg-white border border-dashed border-slate-300 rounded-xl text-center ${
        compact ? 'p-6' : 'p-10'
      }`}
    >
      <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {description && (
        <p className="mt-1.5 text-sm text-slate-500 max-w-lg mx-auto">{description}</p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

