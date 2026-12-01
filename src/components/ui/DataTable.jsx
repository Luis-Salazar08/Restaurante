import { Search, X } from 'lucide-react'
import { Button } from './Button'
import { EmptyState, Loading } from './Feedback'
import { cn } from '../../lib/utils'

export function DataTable({
  columns = [],
  data = [],
  searchKeys = [],
  search,
  onSearchChange,
  placeholder = 'Buscar…',
  loading = false,
  emptyText = 'No hay registros todavía',
  emptyDescription,
  actions,
  rowKey = (row) => row.id,
  onRowClick,
  compact = false,
}) {
  const filtered = search && searchKeys.length
    ? data.filter((row) => searchKeys.some((key) =>
        String(row[key] ?? '').toLowerCase().includes(search.toLowerCase())))
    : data

  return (
    <div>
      {(onSearchChange || actions) && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {onSearchChange && (
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder={placeholder}
                className="input-base pl-9 pr-9"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}

      {loading ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <EmptyState title={emptyText} description={emptyDescription} />
      ) : (
        <div className="scroll-thin overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                {columns.map((column) => (
                  <th key={column.key} className={cn('whitespace-nowrap px-4 py-3', column.className)}>
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    'transition hover:bg-slate-50',
                    onRowClick && 'cursor-pointer',
                  )}
                >
                  {columns.map((column) => (
                    <td key={column.key} className={cn('px-4 py-3 align-middle', !compact && 'py-3.5', column.cellClassName)}>
                      {column.render ? column.render(row) : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && filtered.length > 0 && (
        <p className="mt-3 text-xs text-slate-500">{filtered.length} registro{filtered.length === 1 ? '' : 's'}</p>
      )}
    </div>
  )
}

export function TableActions({ children }) {
  return <div className="flex items-center justify-end gap-1">{children}</div>
}

export function IconButton({ icon: Icon, label, className, ...props }) {
  return (
    <Button variant="ghost" size="icon" className={className} title={label} aria-label={label} {...props}>
      <Icon className="h-4 w-4" />
    </Button>
  )
}
