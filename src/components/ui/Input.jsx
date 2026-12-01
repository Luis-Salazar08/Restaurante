import { cn } from '../../lib/utils'

export function Input({ label, error, hint, className, id, icon: Icon, ...props }) {
  return (
    <div className={cn('w-full', className)}>
      {label && <label htmlFor={id} className="label-base">{label}</label>}
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />}
        <input
          id={id}
          className={cn(
            'input-base',
            Icon && 'pl-9',
            error && 'border-rose-300 focus:border-rose-400 focus:ring-rose-100',
          )}
          {...props}
        />
      </div>
      {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  )
}

export function Select({ label, error, hint, className, id, children, ...props }) {
  return (
    <div className={cn('w-full', className)}>
      {label && <label htmlFor={id} className="label-base">{label}</label>}
      <select id={id} className={cn('input-base', error && 'border-rose-300 focus:border-rose-400 focus:ring-rose-100')} {...props}>
        {children}
      </select>
      {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  )
}

export function Textarea({ label, error, hint, className, id, rows = 3, ...props }) {
  return (
    <div className={cn('w-full', className)}>
      {label && <label htmlFor={id} className="label-base">{label}</label>}
      <textarea id={id} rows={rows} className={cn('input-base resize-none', error && 'border-rose-300 focus:border-rose-400 focus:ring-rose-100')} {...props} />
      {error ? <p className="mt-1 text-xs text-rose-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  )
}
