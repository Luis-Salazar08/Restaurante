import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Activity, CalendarDays, CircleDollarSign, Clock3, ShoppingBag, Utensils } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { StatCard } from '../components/ui/StatCard'
import { Badge } from '../components/ui/Badge'
import { EmptyState, ErrorState, Loading } from '../components/ui/Feedback'
import { useRealtime } from '../hooks/useRealtime'
import { getDashboardStats } from '../services/reportsService'
import { formatCurrency, formatDate, localDateInput, timeAgo } from '../lib/utils'
import { OrderStatusBadge } from '../components/ui/StatusBadge'

const CHART_COLORS = ['#ea580c', '#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b']

export function DashboardPage() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [days, setDays] = useState(30)

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const to = localDateInput()
      const from = localDateInput(new Date(Date.now() - days * 86400000))
      setStats(await getDashboardStats(from, to))
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [days])

  useEffect(() => { load() }, [load])

  useRealtime({
    table: 'orders',
    event: '*',
    channelName: 'dashboard-orders',
    onChange: () => load(),
  })

  useRealtime({
    table: 'tables',
    event: '*',
    channelName: 'dashboard-tables',
    onChange: () => load(),
  })

  const daily = useMemo(() => (stats?.daily_sales || []).map((item) => ({
    ...item,
    label: formatDate(item.date, { day: '2-digit', month: 'short', year: undefined }),
  })), [stats])

  const topProducts = stats?.top_products || []
  const recent = stats?.recent_activity || []

  if (loading && !stats) return <Loading label="Cargando resumen del restaurante…" />
  if (error && !stats) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">Resumen de la operación, actualizado en tiempo real.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
            className="input-base w-auto"
            aria-label="Rango del gráfico"
          >
            <option value={7}>Últimos 7 días</option>
            <option value={15}>Últimos 15 días</option>
            <option value={30}>Últimos 30 días</option>
            <option value={60}>Últimos 60 días</option>
          </select>
          <Badge tone="emerald" dot>En vivo</Badge>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ventas de hoy" value={stats?.sales_today} currency icon={CircleDollarSign} hint="Pedidos no cancelados" />
        <StatCard label="Ventas de la semana" value={stats?.sales_week} currency icon={CalendarDays} tone="blue" />
        <StatCard label="Ventas del mes" value={stats?.sales_month} currency icon={Activity} tone="emerald" />
        <StatCard label="Pedidos de hoy" value={stats?.orders_today} icon={ShoppingBag} tone="amber" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pedidos pendientes" value={stats?.pending_orders} icon={Clock3} tone="amber" />
        <StatCard label="En preparación" value={stats?.preparing_orders} icon={Utensils} tone="brand" />
        <StatCard label="Mesas ocupadas" value={stats?.occupied_tables} icon={Activity} tone="rose" />
        <StatCard label="Mesas disponibles" value={stats?.available_tables} icon={Activity} tone="emerald" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Ventas por día" description={`Últimos ${days} días`} className="xl:col-span-2">
          {daily.length === 0 ? (
            <EmptyState title="Sin ventas en el periodo" description="Registra pedidos para ver la evolución." />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false}
                    tickFormatter={(value) => `S/${value}`} />
                  <Tooltip formatter={(value) => [formatCurrency(value), 'Ventas']} />
                  <Bar dataKey="total" fill="#ea580c" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title="Productos más vendidos" description="Según cantidad vendida">
          {topProducts.length === 0 ? (
            <EmptyState title="Sin datos" description="Aún no hay productos vendidos en el periodo." icon={Utensils} />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={topProducts} dataKey="quantity" nameKey="name" cx="50%" cy="45%" outerRadius="70%" innerRadius="38%">
                    {topProducts.map((_, index) => <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(value, name) => [value, name]} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <Card title="Actividad reciente" description="Últimos pedidos registrados">
        {recent.length === 0 ? (
          <EmptyState title="Sin actividad" description="Los pedidos aparecerán aquí en cuanto se registren." />
        ) : (
          <div className="divide-y divide-slate-100">
            {recent.map((item) => (
              <div key={item.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-600">
                    {item.code?.slice(-2)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{item.code}</p>
                    <p className="text-xs text-slate-500">{item.mode} · {timeAgo(item.created_at)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 pl-12 sm:pl-0">
                  <OrderStatusBadge status={item.status} />
                  <span className="text-sm font-semibold tabular-nums text-slate-800">{formatCurrency(item.total)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
