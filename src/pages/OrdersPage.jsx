import { useCallback, useEffect, useMemo, useState } from 'react'
import { Eye, Plus } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { DataTable } from '../components/ui/DataTable'
import { EmptyState, ErrorState } from '../components/ui/Feedback'
import { Input, Select } from '../components/ui/Input'
import { OrderForm } from '../components/forms/OrderForm'
import { OrderStatusBadge } from '../components/ui/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useRealtime } from '../hooks/useRealtime'
import { listOrders, getOrder, createOrder, updateOrderStatus } from '../services/ordersService'
import { listProducts, listAddons, listProductAddons } from '../services/catalogService'
import { listTables } from '../services/tablesService'
import {
  ORDER_STATUSES, ORDER_MODES, MODE_MAP, ROLES,
} from '../lib/constants'
import { formatCurrency, formatDateTime, getErrorMessage, localDateInput } from '../lib/utils'

export function OrdersPage() {
  const { role } = useAuth()
  const toast = useToast()
  const [orders, setOrders] = useState([])
  const [products, setProducts] = useState([])
  const [addons, setAddons] = useState([])
  const [productAddons, setProductAddons] = useState([])
  const [tables, setTables] = useState([])
  const [filters, setFilters] = useState({ status: 'all', mode: 'all', from: '', to: '' })
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [detail, setDetail] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    try {
      const [o, p, a, pa, t] = await Promise.all([
        listOrders(filters), listProducts(), listAddons(), listProductAddons(), listTables(),
      ])
      setOrders(o)
      setProducts(p)
      setAddons(a)
      setProductAddons(pa)
      setTables(t)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => { load() }, [load])
  useRealtime({ table: 'orders', event: '*', channelName: 'orders-page', onChange: () => load() })
  useRealtime({ table: 'queue_tickets', event: '*', channelName: 'orders-queue', onChange: () => load() })

  const filtered = useMemo(() => orders.filter((order) =>
    !search || `${order.code} ${order.customer_name || ''} ${order.tables?.code || ''}`
      .toLowerCase().includes(search.toLowerCase())), [orders, search])

  const openDetail = async (order) => {
    try {
      setDetail(await getOrder(order.id))
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleCreate = async (payload) => {
    setSubmitting(true)
    try {
      const order = await createOrder(payload)
      toast.success(`Pedido ${order.code} registrado`)
      setCreateOpen(false)
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err), 'No se pudo registrar el pedido')
    } finally {
      setSubmitting(false)
    }
  }

  const handleStatus = async (orderId, status) => {
    try {
      await updateOrderStatus(orderId, status)
      toast.success('Estado actualizado')
      setDetail((current) => (current?.id === orderId ? { ...current, status } : current))
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const canChangeStatus = [ROLES.ADMIN, ROLES.CASHIER, ROLES.COOK, ROLES.WAITER].includes(role)

  const columns = [
    { key: 'code', label: 'Pedido', render: (row) => <span className="font-semibold text-slate-800">{row.code}</span> },
    { key: 'created', label: 'Fecha', render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.created_at)}</span> },
    { key: 'mode', label: 'Modalidad', render: (row) => (
      <Badge tone="slate">{row.tables?.code ? `Mesa ${row.tables.code}` : MODE_MAP[row.mode]?.label || row.mode}</Badge>
    ) },
    { key: 'customer', label: 'Cliente', render: (row) => row.customer_name || '—' },
    { key: 'ticket', label: 'Turno', render: (row) => row.queue_tickets?.[0]?.code || '—' },
    { key: 'status', label: 'Estado', render: (row) => <OrderStatusBadge status={row.status} /> },
    { key: 'total', label: 'Total', render: (row) => <span className="font-semibold tabular-nums">{formatCurrency(row.total)}</span> },
    {
      key: 'actions', label: '', cellClassName: 'text-right',
      render: (row) => <Button variant="ghost" size="icon" icon={Eye} label="Ver detalle" onClick={(event) => { event.stopPropagation(); openDetail(row) }} />,
    },
  ]

  if (error && orders.length === 0) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Gestión de pedidos</h1>
          <p className="mt-1 text-sm text-slate-500">Registro, seguimiento y cambio de estados.</p>
        </div>
        <Button icon={Plus} onClick={() => setCreateOpen(true)}>Nuevo pedido</Button>
      </header>

      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select id="filter-status" label="Estado" value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="all">Todos</option>
            {ORDER_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
          </Select>
          <Select id="filter-mode" label="Modalidad" value={filters.mode}
            onChange={(e) => setFilters({ ...filters, mode: e.target.value })}>
            <option value="all">Todas</option>
            {ORDER_MODES.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
          </Select>
          <Input id="filter-from" label="Desde" type="date" value={filters.from} max={localDateInput()}
            onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
          <Input id="filter-to" label="Hasta" type="date" value={filters.to} max={localDateInput()}
            onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
          <div className="flex items-end">
            <Button variant="secondary" className="w-full" onClick={() => setFilters({ status: 'all', mode: 'all', from: '', to: '' })}>
              Limpiar filtros
            </Button>
          </div>
        </div>
        <DataTable
          columns={columns}
          data={filtered}
          loading={loading}
          search={search}
          onSearchChange={setSearch}
          placeholder="Buscar por código, cliente o mesa…"
          emptyText="No hay pedidos que coincidan"
          onRowClick={openDetail}
        />
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Nuevo pedido" size="xl">
        <OrderForm
          products={products}
          tables={tables}
          addons={addons}
          productAddons={productAddons}
          submitting={submitting}
          onCancel={() => setCreateOpen(false)}
          onSubmit={handleCreate}
        />
      </Modal>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={`Detalle de ${detail?.code || 'pedido'}`}
        description={detail ? `${formatDateTime(detail.created_at)} · ${MODE_MAP[detail.mode]?.label || detail.mode}` : ''}
        size="lg"
        footer={<Button variant="secondary" onClick={() => setDetail(null)}>Cerrar</Button>}
      >
        {detail && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={detail.status} />
              <Badge tone={detail.payment_status === 'pagado' ? 'emerald' : 'amber'}>
                {detail.payment_status === 'pagado' ? 'Pagado' : detail.payment_status === 'reembolsado' ? 'Reembolsado' : 'Pendiente de pago'}
              </Badge>
              {detail.queue_tickets?.[0] && <Badge tone="blue">Turno {detail.queue_tickets[0].code}</Badge>}
            </div>

            {detail.observations && (
              <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                <strong>Observaciones:</strong> {detail.observations}
              </div>
            )}

            <div className="scroll-thin overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[500px] text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr><th className="px-3 py-2 text-left">Producto</th><th className="px-3 py-2 text-center">Cant.</th><th className="px-3 py-2 text-right">Precio</th><th className="px-3 py-2 text-right">Total</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.order_items?.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2">
                        <p className="font-medium">{item.products?.name}</p>
                        {item.observations && <p className="text-xs italic text-slate-500">{item.observations}</p>}
                        {item.order_item_addons?.length > 0 && (
                          <p className="text-xs text-slate-500">+ {item.order_item_addons.map((a) => `${a.name} x${a.quantity}`).join(', ')}</p>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center">{item.quantity}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(item.unit_price - item.discount)}</td>
                      <td className="px-3 py-2 text-right font-medium tabular-nums">
                        {formatCurrency((item.unit_price - item.discount) * item.quantity + (item.order_item_addons || []).reduce((sum, a) => sum + a.price * a.quantity, 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <div className="w-full max-w-xs space-y-1 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{formatCurrency(detail.subtotal)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Descuento</span><span>-{formatCurrency(detail.discount)}</span></div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold"><span>Total</span><span>{formatCurrency(detail.total)}</span></div>
              </div>
            </div>

            {canChangeStatus && detail.status !== 'entregado' && detail.status !== 'cancelado' && (
              <div className="border-t border-slate-100 pt-4">
                <Select id="detail-status" label="Cambiar estado" value={detail.status}
                  onChange={(event) => handleStatus(detail.id, event.target.value)}>
                  {ORDER_STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
                </Select>
              </div>
            )}

            {detail.payments?.length > 0 && (
              <div className="border-t border-slate-100 pt-4">
                <p className="mb-2 text-sm font-semibold">Pagos registrados</p>
                {detail.payments.map((payment) => (
                  <div key={payment.id} className="flex justify-between py-1 text-sm">
                    <span className="text-slate-500">{payment.method} · {formatDateTime(payment.paid_at)}</span>
                    <span className="font-medium">{formatCurrency(payment.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
