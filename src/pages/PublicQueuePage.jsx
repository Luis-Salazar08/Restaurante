import { useCallback, useEffect, useState } from 'react'
import { ChefHat, Clock3, Ticket } from 'lucide-react'
import { getPublicBoard } from '../services/queueService'
import { useRealtime } from '../hooks/useRealtime'
import { formatTime } from '../lib/utils'
import { Badge } from '../components/ui/Badge'

export function PublicQueuePage() {
  const [tickets, setTickets] = useState([])
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState(null)

  const load = useCallback(async () => {
    try {
      setTickets(await getPublicBoard())
      setUpdatedAt(new Date())
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    load()
    // Respaldo periódico por si Realtime se reconecta; la fuente principal es el evento.
    const interval = setInterval(load, 15000)
    return () => clearInterval(interval)
  }, [load])

  useRealtime({
    table: 'public_queue_board',
    event: '*',
    channelName: 'public-queue-board',
    enabled: true,
    onChange: () => load(),
  })

  const called = tickets.find((ticket) => ticket.status === 'llamado')
  const waiting = tickets.filter((ticket) => ticket.status === 'esperando').sort((a, b) => a.ticket_number - b.ticket_number).slice(0, 8)

  return (
    <div className="min-h-screen bg-slate-900 p-4 text-white sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-10 flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600"><ChefHat className="h-7 w-7" /></div>
            <div>
              <h1 className="text-2xl font-semibold">Turnos y pedidos</h1>
              <p className="text-sm text-slate-400">Pantalla pública · actualización automática</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            {updatedAt ? `Actualizado ${formatTime(updatedAt)}` : 'Conectando…'}
          </div>
        </header>

        {error && (
          <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            No se pudo cargar la cola: {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <section className="rounded-2xl border border-slate-700 bg-slate-800 p-8 text-center sm:p-12">
            <p className="text-sm font-medium uppercase tracking-widest text-slate-400">Turno en atención</p>
            <p className={`mt-6 font-bold tabular-nums ${called ? 'text-8xl text-brand-400 sm:text-9xl' : 'text-6xl text-slate-600'}`}>
              {called?.code || '—'}
            </p>
            <p className="mt-6 text-lg text-slate-300">
              {called ? 'Pase a la barra / cocina' : 'Esperando el siguiente turno'}
            </p>
          </section>

          <section className="rounded-2xl border border-slate-700 bg-slate-800 p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-semibold">En espera</h2>
              <Badge tone="brand" className="bg-brand-500/10 text-brand-300 ring-brand-500/30">{waiting.length}</Badge>
            </div>
            {waiting.length === 0 ? (
              <div className="flex min-h-60 flex-col items-center justify-center text-slate-500">
                <Ticket className="mb-3 h-8 w-8" />
                <p>No hay turnos pendientes</p>
              </div>
            ) : (
              <div className="space-y-3">
                {waiting.map((ticket, index) => (
                  <div key={ticket.code} className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-slate-300">
                        {index + 1}
                      </span>
                      <span className="text-xl font-semibold tabular-nums">{ticket.code}</span>
                    </div>
                    <span className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Clock3 className="h-3.5 w-3.5" /> {formatTime(ticket.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <footer className="mt-10 text-center text-xs text-slate-600">
          Los datos mostrados son exclusivamente los turnos del día. No se muestran datos personales de los clientes.
        </footer>
      </div>
    </div>
  )
}
