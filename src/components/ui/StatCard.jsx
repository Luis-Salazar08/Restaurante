import { cn, formatCurrency } from '../../lib/utils'

export function StatCard({ label, value, icon: Icon, hint, tone = 'brand', currency = false }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    blue: 'bg-blue-50 text-blue-600',
    slate: 'bg-slate-100 text-slate-600',
  }

  return (
    <div className="card-base flex items-start justify-between gap-4 p-4 sm:p-5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-slate-500">{label}</p>
        <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">
          {currency ? formatCurrency(value) : value ?? '0'}
        </p>
        {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      </div>
      {Icon && (
        <div className={cn('rounded-lg p-2.5', tones[tone] || tones.brand)}>
          <Icon className="h-5 w-5" />
        </div>
      )}
    </div>
  )
}
