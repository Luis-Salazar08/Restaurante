import { AlertCircle, Inbox, Loader2, RefreshCw } from 'lucide-react'
import { Button } from './Button'
import { cn } from '../../lib/utils'

export function Loading({ label = 'Cargando…', className }) {
  return (
    <div className={cn('flex min-h-[180px] flex-col items-center justify-center gap-3 text-slate-500', className)}>
      <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
      <p className="text-sm">{label}</p>
    </div>
  )
}

export function EmptyState({ title = 'Sin resultados', description, icon: Icon = Inbox, action, className }) {
  return (
    <div className={cn('flex min-h-[200px] flex-col items-center justify-center px-4 text-center', className)}>
      <div className="mb-3 rounded-full bg-slate-100 p-3">
        <Icon className="h-6 w-6 text-slate-400" />
      </div>
      <p className="font-medium text-slate-700">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center px-4 text-center">
      <AlertCircle className="mb-3 h-7 w-7 text-rose-500" />
      <p className="font-medium text-slate-700">No se pudo cargar la información</p>
      <p className="mt-1 max-w-md text-sm text-slate-500">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={RefreshCw} className="mt-4" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  )
}
