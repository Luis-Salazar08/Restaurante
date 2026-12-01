import { useCallback, useEffect, useState } from 'react'
import { Boxes, Pencil, Plus, Trash2 } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState, ErrorState, Loading } from '../components/ui/Feedback'
import { TableForm } from '../components/forms/TableForm'
import { TableStatusBadge, OrderStatusBadge } from '../components/ui/StatusBadge'
import { useToast } from '../context/ToastContext'
import { useRealtime } from '../hooks/useRealtime'
import { listTables, createTable, updateTable, deleteTable, setTableStatus, listTableOrders } from '../services/tablesService'
import { TABLE_STATUSES } from '../lib/constants'
import { cn, formatCurrency, formatTime, getErrorMessage } from '../lib/utils'

const STATUS_TONE = {
  disponible: 'border-emerald-200 bg-emerald-50/60',
  ocupada: 'border-rose-200 bg-rose-50/60',
  reservada: 'border-amber-200 bg-amber-50/60',
  limpieza: 'border-slate-200 bg-slate-50',
}

export function TablesPage() {
  const toast = useToast()
  const [tables, setTables] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formModal, setFormModal] = useState({ open: false, item: null })
  const [detail, setDetail] = useState(null)
  const [orders, setOrders] = useState([])
  const [deleting, setDeleting] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    try {
      setTables(await listTables())
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useRealtime({ table: 'tables', event: '*', channelName: 'tables-page', onChange: () => load() })

  const openDetail = async (table) => {
    setDetail(table)
    try {
      setOrders(await listTableOrders(table.id))
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleSave = async (payload) => {
    setSubmitting(true)
    try {
      if (formModal.item) await updateTable(formModal.item.id, payload)
      else await createTable(payload)
      toast.success('Mesa guardada')
      setFormModal({ open: false, item: null })
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleStatus = async (table, status) => {
    setTables((current) => current.map((t) => (t.id === table.id ? { ...t, status } : t)))
    try {
      await setTableStatus(table.id, status)
    } catch (err) {
      toast.error(getErrorMessage(err))
      await load()
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setSubmitting(true)
    try {
      await deleteTable(deleting.id)
      toast.success('Mesa eliminada')
      setDeleting(null)
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (error && tables.length === 0) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Gestión de mesas</h1>
          <p className="mt-1 text-sm text-slate-500">Disponibilidad en tiempo real y pedidos asociados.</p>
        </div>
        <Button icon={Plus} onClick={() => setFormModal({ open: true, item: null })}>Nueva mesa</Button>
      </header>

      <div className="flex flex-wrap gap-4 text-xs text-slate-500">
        {TABLE_STATUSES.map((status) => (
          <span key={status.value} className="inline-flex items-center gap-1.5">
            <span className={cn('h-2.5 w-2.5 rounded-full', {
              'bg-emerald-500': status.value === 'disponible',
              'bg-rose-500': status.value === 'ocupada',
              'bg-amber-500': status.value === 'reservada',
              'bg-slate-400': status.value === 'limpieza',
            })} />
            {status.label}: {tables.filter((t) => t.status === status.value).length}
          </span>
        ))}
      </div>

      {loading ? <Loading /> : tables.length === 0 ? (
        <Card><EmptyState title="No hay mesas registradas" description="Crea las mesas de tu salón para comenzar." icon={Boxes} /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tables.map((table) => (
            <div key={table.id} className={cn('rounded-xl border p-4 transition', STATUS_TONE[table.status])}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-semibold text-slate-900">{table.code}</p>
                  <p className="text-xs text-slate-500">{table.seats} sillas {table.location ? `· ${table.location}` : ''}</p>
                </div>
                <button onClick={() => setDeleting(table)} className="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-500" aria-label="Eliminar mesa">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4"><TableStatusBadge status={table.status} /></div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setFormModal({ open: true, item: table })}>Editar</Button>
                <Button variant="secondary" size="sm" onClick={() => openDetail(table)}>Pedidos</Button>
              </div>
              <select
                value={table.status}
                onChange={(event) => handleStatus(table, event.target.value)}
                className="input-base mt-3 h-9 text-xs"
                aria-label={`Cambiar estado de ${table.code}`}
              >
                {TABLE_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={formModal.open}
        onClose={() => setFormModal({ open: false, item: null })}
        title={formModal.item ? `Editar mesa ${formModal.item.code}` : 'Nueva mesa'}
        size="sm"
      >
        <TableForm
          key={formModal.item?.id || 'new'}
          initial={formModal.item}
          submitting={submitting}
          onCancel={() => setFormModal({ open: false, item: null })}
          onSubmit={handleSave}
        />
      </Modal>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={`Pedidos de ${detail?.code || ''}`}
        description="Historial de pedidos asignados a esta mesa."
        size="lg"
        footer={<Button variant="secondary" onClick={() => setDetail(null)}>Cerrar</Button>}
      >
        {orders.length === 0 ? (
          <EmptyState title="Sin pedidos" description="Esta mesa todavía no tiene pedidos registrados." />
        ) : (
          <div className="divide-y divide-slate-100">
            {orders.map((order) => (
              <div key={order.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium">{order.code}</p>
                  <p className="text-xs text-slate-500">{formatTime(order.created_at)} · {order.customer_name || 'Sin nombre'}</p>
                </div>
                <div className="flex items-center gap-3">
                  <OrderStatusBadge status={order.status} />
                  <span className="text-sm font-semibold tabular-nums">{formatCurrency(order.total)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Eliminar mesa"
        message={`¿Eliminar la mesa ${deleting?.code || ''}? Los pedidos históricos se conservarán sin mesa asignada.`}
        confirmLabel="Eliminar"
        loading={submitting}
      />
    </div>
  )
}
