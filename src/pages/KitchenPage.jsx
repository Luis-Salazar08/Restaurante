import { useCallback, useEffect, useRef, useState } from 'react'
import { BellRing, ChefHat, Check, Clock3, Utensils } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { EmptyState, ErrorState, Loading } from '../components/ui/Feedback'
import { useToast } from '../context/ToastContext'
import { useRealtime } from '../hooks/useRealtime'
import { listKitchenOrders, updateOrderStatus } from '../services/ordersService'
import { KITCHEN_COLUMNS, MODE_MAP } from '../lib/constants'
import { cn, formatElapsed, formatTime, getErrorMessage } from '../lib/utils'

function beep() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext) return
    const context = new AudioContext()
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.frequency.value = 880
    gain.gain.setValueAtTime(0.08, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.35)
    oscillator.start()
    oscillator.stop(context.currentTime + 0.35)
  } catch {
    // El sonido es opcional; no interrumpe la operación si el navegador lo bloquea.
  }
}

export function KitchenPage() {
  const toast = useToast()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notificationsEnabled, setNotificationsEnabled] = useState(false)
  const initialized = useRef(false)

  const load = useCallback(async () => {
    try {
      setOrders(await listKitchenOrders())
      setError('')
      initialized.current = true
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  useRealtime({
    table: 'orders',
    event: '*',
    channelName: 'kitchen-orders',
    onChange: (payload) => {
      if (payload.eventType === 'INSERT' && initialized.current) {
        beep()
        toast.info('Ingresó un pedido nuevo', payload.new?.code || 'Cocina')
        if (notificationsEnabled && 'Notification' in window && Notification.permission === 'granted') {
          new Notification('Nuevo pedido en cocina', { body: payload.new?.code || '' })
        }
      }
      load()
    },
  })

  useRealtime({
    table: 'order_items',
    event: '*',
    channelName: 'kitchen-items',
    onChange: () => load(),
  })

  const enableNotifications = async () => {
    if (!('Notification' in window)) return
    const permission = await Notification.requestPermission()
    setNotificationsEnabled(permission === 'granted')
    if (permission === 'granted') toast.success('Notificaciones activadas')
    else toast.info('El navegador bloqueó las notificaciones')
  }

  const advance = async (order, target) => {
    const statusMap = {
      preparando: 'en_preparacion',
      listo: 'listo',
      entregado: 'entregado',
    }
    try {
      await updateOrderStatus(order.id, statusMap[target])
      toast.success(`${order.code} → ${target}`)
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  if (error && orders.length === 0) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Sistema de cocina (KDS)</h1>
          <p className="mt-1 text-sm text-slate-500">Pedidos ordenados por antigüedad y prioridad. Actualización automática.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={BellRing} onClick={enableNotifications}>
            {notificationsEnabled ? 'Notificaciones activas' : 'Activar avisos'}
          </Button>
          <Badge tone="emerald" dot>En vivo</Badge>
        </div>
      </header>

      {loading ? <Loading label="Cargando cola de cocina…" /> : orders.length === 0 ? (
        <Card><EmptyState title="Todo al día" description="No hay pedidos activos en cocina." icon={ChefHat} /></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {KITCHEN_COLUMNS.map((column) => {
            const columnOrders = orders
              .filter((order) => order.kitchen_status === column.value)
              .sort((a, b) => b.priority - a.priority || new Date(a.created_at) - new Date(b.created_at))
            return (
              <div key={column.value} className="rounded-xl border border-slate-200 bg-slate-100/60 p-3">
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Badge tone={column.tone} dot>{column.label}</Badge>
                    <span className="text-xs text-slate-500">{columnOrders.length}</span>
                  </div>
                  {column.value === 'pendiente' && <Clock3 className="h-4 w-4 text-slate-400" />}
                </div>

                <div className="space-y-3">
                  {columnOrders.length === 0 && (
                    <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-400">
                      Sin pedidos
                    </div>
                  )}
                  {columnOrders.map((order) => {
                    const next = column.value === 'pendiente' ? 'preparando'
                      : column.value === 'preparando' ? 'listo' : 'entregado'
                    return (
                      <article key={order.id} className={cn(
                        'rounded-lg border bg-white p-4 shadow-sm',
                        order.priority > 0 ? 'border-brand-300' : 'border-slate-200',
                      )}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-slate-900">{order.code}</p>
                              {order.priority > 0 && <Badge tone="brand">Prioritario</Badge>}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {order.tables?.code ? `Mesa ${order.tables.code}` : MODE_MAP[order.mode]?.label} · {formatTime(order.created_at)}
                            </p>
                          </div>
                          <Badge tone="slate">{formatElapsed(order.created_at)}</Badge>
                        </div>

                        <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
                          {order.order_items?.map((item) => (
                            <div key={item.id} className="flex items-start gap-2 text-sm">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-brand-50 text-xs font-bold text-brand-700">
                                {item.quantity}
                              </span>
                              <div className="min-w-0">
                                <p className="font-medium text-slate-800">{item.products?.name}</p>
                                {item.observations && <p className="text-xs italic text-rose-600">{item.observations}</p>}
                              </div>
                            </div>
                          ))}
                        </div>

                        {order.observations && (
                          <p className="mt-3 rounded bg-amber-50 p-2 text-xs text-amber-800">{order.observations}</p>
                        )}

                        <Button
                          className="mt-3 w-full"
                          size="sm"
                          variant={column.value === 'listo' ? 'secondary' : 'primary'}
                          icon={next === 'entregado' ? Check : Utensils}
                          onClick={() => advance(order, next)}
                        >
                          {next === 'preparando' ? 'Iniciar preparación' : next === 'listo' ? 'Marcar listo' : 'Entregar'}
                        </Button>
                      </article>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
