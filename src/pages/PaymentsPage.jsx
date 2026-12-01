import { useCallback, useEffect, useMemo, useState } from 'react'
import { CreditCard, Plus } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { DataTable } from '../components/ui/DataTable'
import { ErrorState } from '../components/ui/Feedback'
import { Input, Select } from '../components/ui/Input'
import { useToast } from '../context/ToastContext'
import { useRealtime } from '../hooks/useRealtime'
import { listPayments, registerPayment, listPayableOrders } from '../services/paymentsService'
import { PAYMENT_METHODS } from '../lib/constants'
import { formatCurrency, formatDateTime, getErrorMessage, localDateInput } from '../lib/utils'

export function PaymentsPage() {
  const toast = useToast()
  const [payments, setPayments] = useState([])
  const [orders, setOrders] = useState([])
  const [filters, setFilters] = useState({ from: '', to: '' })
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({ orderId: '', amount: '', method: 'efectivo', reference: '' })
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    try {
      const [p, o] = await Promise.all([listPayments(filters), listPayableOrders()])
      setPayments(p)
      setOrders(o)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => { load() }, [load])
  useRealtime({ table: 'payments', event: '*', channelName: 'payments-page', onChange: () => load() })
  useRealtime({ table: 'orders', event: '*', channelName: 'payments-orders', onChange: () => load() })

  const paidByOrder = useMemo(() => {
    const map = {}
    payments.forEach((payment) => { map[payment.order_id] = (map[payment.order_id] || 0) + Number(payment.amount) })
    return map
  }, [payments])

  const payableOrders = orders.filter((order) => (paidByOrder[order.id] || 0) < Number(order.total) - 0.01)

  const rows = payments.filter((payment) =>
    !search || `${payment.orders?.code || ''} ${payment.reference || ''} ${payment.method}`
      .toLowerCase().includes(search.toLowerCase()))

  const selectOrder = (orderId) => {
    const order = orders.find((item) => item.id === orderId)
    const outstanding = order ? Number(order.total) - (paidByOrder[order.id] || 0) : 0
    setForm((current) => ({ ...current, orderId, amount: outstanding > 0 ? outstanding.toFixed(2) : '' }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!form.orderId || Number(form.amount) <= 0) return
    setSubmitting(true)
    try {
      await registerPayment(form)
      toast.success('Pago registrado correctamente')
      setModalOpen(false)
      setForm({ orderId: '', amount: '', method: 'efectivo', reference: '' })
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const columns = [
    { key: 'code', label: 'Pedido', render: (row) => <span className="font-semibold">{row.orders?.code || '—'}</span> },
    { key: 'date', label: 'Fecha', render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.paid_at)}</span> },
    { key: 'client', label: 'Cliente', render: (row) => row.orders?.customer_name || '—' },
    { key: 'method', label: 'Método', render: (row) => <Badge tone="slate">{row.method}</Badge> },
    { key: 'reference', label: 'Referencia', render: (row) => row.reference || '—' },
    { key: 'amount', label: 'Monto', render: (row) => <span className="font-semibold tabular-nums">{formatCurrency(row.amount)}</span> },
  ]

  if (error && payments.length === 0) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Pagos y transacciones</h1>
          <p className="mt-1 text-sm text-slate-500">Registro de cobros en efectivo, tarjeta o transferencia.</p>
        </div>
        <Button icon={Plus} onClick={() => setModalOpen(true)}>Registrar pago</Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card bodyClassName="p-5"><p className="text-sm text-slate-500">Total cobrado</p><p className="mt-1 text-2xl font-semibold">{formatCurrency(payments.reduce((sum, p) => sum + Number(p.amount), 0))}</p></Card>
        <Card bodyClassName="p-5"><p className="text-sm text-slate-500">Transacciones</p><p className="mt-1 text-2xl font-semibold">{payments.length}</p></Card>
        <Card bodyClassName="p-5"><p className="text-sm text-slate-500">Pedidos por cobrar</p><p className="mt-1 text-2xl font-semibold">{payableOrders.length}</p></Card>
      </div>

      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <Input id="pay-from" label="Desde" type="date" value={filters.from} max={localDateInput()}
            onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
          <Input id="pay-to" label="Hasta" type="date" value={filters.to} max={localDateInput()}
            onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
          <div className="flex items-end"><Button variant="secondary" className="w-full" onClick={() => setFilters({ from: '', to: '' })}>Limpiar</Button></div>
        </div>
        <DataTable columns={columns} data={rows} loading={loading} search={search} onSearchChange={setSearch}
          placeholder="Buscar por pedido o referencia…" emptyText="No hay pagos registrados" />
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Registrar pago" size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit" form="payment-form" loading={submitting} icon={CreditCard}>Guardar pago</Button>
          </>
        }>
        <form id="payment-form" onSubmit={handleSubmit} className="space-y-4">
          <Select id="payment-order" label="Pedido" required value={form.orderId}
            onChange={(e) => selectOrder(e.target.value)}>
            <option value="">Seleccionar pedido…</option>
            {payableOrders.map((order) => (
              <option key={order.id} value={order.id}>
                {order.code} · {order.customer_name || 'Sin cliente'} · Pendiente {formatCurrency(Number(order.total) - (paidByOrder[order.id] || 0))}
              </option>
            ))}
          </Select>
          {payableOrders.length === 0 && <p className="text-xs text-amber-600">No hay pedidos con saldo pendiente.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input id="payment-amount" label="Monto (PEN)" type="number" step="0.01" min="0.01" required
              value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <Select id="payment-method" label="Método de pago" value={form.method}
              onChange={(e) => setForm({ ...form, method: e.target.value })}>
              {PAYMENT_METHODS.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}
            </Select>
          </div>
          <Input id="payment-reference" label="Referencia / número de operación (opcional)"
            value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
        </form>
      </Modal>
    </div>
  )
}
