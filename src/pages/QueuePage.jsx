import { useCallback, useEffect, useState } from 'react'
import { BellRing, Check, ExternalLink, ListOrdered, Timer, X } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { EmptyState, ErrorState, Loading } from '../components/ui/Feedback'
import { TicketStatusBadge } from '../components/ui/StatusBadge'
import { useToast } from '../context/ToastContext'
import { useRealtime } from '../hooks/useRealtime'
import { callNextTicket, completeTicket, listTickets } from '../services/queueService'
import { formatTime, getErrorMessage, timeAgo } from '../lib/utils'

export function QueuePage() {
  const toast = useToast()
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setTickets(await listTickets())
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useRealtime({ table: 'queue_tickets', event: '*', channelName: 'queue-page', onChange: () => load() })

  const called = tickets.find((ticket) => ticket.status === 'llamado')
  const waiting = tickets.filter((ticket) => ticket.status === 'esperando').sort((a, b) => a.ticket_number - b.ticket_number)
  const finished = tickets.filter((ticket) => ['atendido', 'cancelado'].includes(ticket.status)).slice(0, 12)
  const estimated = waiting.length ? Math.max(...waiting.map((ticket) => ticket.estimated_minutes || 0)) * waiting.length : 0

  const handleCall = async () => {
    setBusy(true)
    try {
      const ticket = await callNextTicket()
      if (ticket) toast.success(`Turno ${ticket.code} llamado`)
      else toast.info('No hay turnos en espera')
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const handleComplete = async (ticket, status) => {
    setBusy(true)
    try {
      await completeTicket(ticket.id, status)
      toast.success(status === 'atendido' ? `Turno ${ticket.code} atendido` : `Turno ${ticket.code} cancelado`)
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (error && tickets.length === 0) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Gestión de colas</h1>
          <p className="mt-1 text-sm text-slate-500">Turnos únicos por día, llamadas seguras y sincronización en tiempo real.</p>
        </div>
        <div className="flex gap-2">
          <a href="/turnos-publicos" target="_blank" rel="noreferrer">
            <Button variant="secondary" icon={ExternalLink}>Pantalla pública</Button>
          </a>
          <Button icon={BellRing} onClick={handleCall} loading={busy}>Llamar siguiente turno</Button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="sm:col-span-2" bodyClassName="p-6">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div>
              <p className="text-sm font-medium text-slate-500">Turno en atención</p>
              {called ? (
                <>
                  <p className="mt-1 text-5xl font-bold tabular-nums text-brand-600">{called.code}</p>
                  <p className="mt-2 text-sm text-slate-500">
                    {called.orders?.customer_name || called.orders?.code || 'Pedido'} · Llamado {formatTime(called.called_at)}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-2xl font-semibold text-slate-300">—</p>
              )}
            </div>
            {called && (
              <div className="flex flex-col gap-2 sm:min-w-40">
                <Button variant="primary" icon={Check} onClick={() => handleComplete(called, 'atendido')} loading={busy}>Atendido</Button>
                <Button variant="secondary" icon={X} onClick={() => handleComplete(called, 'cancelado')} loading={busy}>Cancelar turno</Button>
              </div>
            )}
          </div>
        </Card>

        <Card bodyClassName="p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-brand-50 p-2.5"><Timer className="h-5 w-5 text-brand-600" /></div>
            <div>
              <p className="text-sm text-slate-500">Espera estimada</p>
              <p className="text-2xl font-semibold">{estimated} min</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-500">{waiting.length} turno{waiting.length === 1 ? '' : 's'} en espera</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Turnos en espera" description="Ordenados por llegada" actions={<Badge tone="amber">{waiting.length}</Badge>}>
          {loading ? <Loading /> : waiting.length === 0 ? (
            <EmptyState title="Cola vacía" description="Los nuevos pedidos generarán turnos automáticamente." icon={ListOrdered} />
          ) : (
            <div className="space-y-2">
              {waiting.map((ticket) => (
                <div key={ticket.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3">
                  <div>
                    <p className="font-semibold tabular-nums">{ticket.code}</p>
                    <p className="text-xs text-slate-500">{ticket.orders?.code || 'Pedido'} · {timeAgo(ticket.created_at)}</p>
                  </div>
                  <TicketStatusBadge status={ticket.status} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Atendidos y cancelados" description="Historial reciente de turnos">
          {finished.length === 0 ? (
            <EmptyState title="Sin historial" description="Los turnos finalizados aparecerán aquí." />
          ) : (
            <div className="space-y-2">
              {finished.map((ticket) => (
                <div key={ticket.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3">
                  <div>
                    <p className="font-medium tabular-nums">{ticket.code}</p>
                    <p className="text-xs text-slate-500">{formatTime(ticket.created_at)}</p>
                  </div>
                  <TicketStatusBadge status={ticket.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
