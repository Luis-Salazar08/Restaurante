import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Download, FileBarChart } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { StatCard } from '../components/ui/StatCard'
import { DataTable } from '../components/ui/DataTable'
import { EmptyState, ErrorState, Loading } from '../components/ui/Feedback'
import { Input } from '../components/ui/Input'
import { Badge } from '../components/ui/Badge'
import { getSalesReport } from '../services/reportsService'
import { formatCurrency, formatDate, localDateInput, downloadCsv } from '../lib/utils'

export function ReportsPage() {
  const [from, setFrom] = useState(() => {
    const date = new Date()
    date.setDate(date.getDate() - 29)
    return localDateInput(date)
  })
  const [to, setTo] = useState(localDateInput)
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (from > to) return setError('La fecha de inicio debe ser menor o igual a la fecha final')
    setLoading(true)
    try {
      setReport(await getSalesReport(from, to))
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [from, to])

  useEffect(() => { load() }, [load])

  const daily = useMemo(() => (report?.daily || []).map((item) => ({
    ...item,
    label: formatDate(item.date, { day: '2-digit', month: 'short', year: undefined }),
  })), [report])

  const exportReport = () => {
    const rows = [
      ...(report?.daily || []).map((item) => ({
        tipo: 'venta_diaria', fecha: item.date, descripcion: `${item.orders} pedidos`, total: item.total,
      })),
      ...(report?.top_products || []).map((item) => ({
        tipo: 'producto', fecha: '', descripcion: `${item.name} (${item.quantity})`, total: item.revenue,
      })),
      ...(report?.payment_methods || []).map((item) => ({
        tipo: 'metodo_pago', fecha: '', descripcion: item.method, total: item.total,
      })),
    ]
    downloadCsv(`reporte-${from}-a-${to}.csv`, rows)
  }

  if (error && !report) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Reportes y estadísticas</h1>
          <p className="mt-1 text-sm text-slate-500">Ventas, métodos de pago y productos más vendidos por periodo.</p>
        </div>
        <Button variant="secondary" icon={Download} onClick={exportReport} disabled={!report}>Exportar CSV</Button>
      </header>

      <Card bodyClassName="p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Input id="report-from" label="Desde" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          <Input id="report-to" label="Hasta" type="date" value={to} max={localDateInput()} onChange={(e) => setTo(e.target.value)} />
          <Button onClick={load} loading={loading}>Generar reporte</Button>
        </div>
        {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
      </Card>

      {loading && !report ? <Loading /> : report && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Ventas del periodo" value={report.total_sales} currency icon={FileBarChart} />
            <StatCard label="Pedidos" value={report.total_orders} icon={FileBarChart} tone="blue" />
            <StatCard label="Días analizados" value={daily.length} icon={FileBarChart} tone="slate" />
          </div>

          <Card title="Ventas diarias" description={`${formatDate(from)} — ${formatDate(to)}`}>
            {daily.length === 0 ? <EmptyState /> : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(value) => [formatCurrency(value), 'Ventas']} />
                    <Bar dataKey="total" fill="#ea580c" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Productos más vendidos" description="Top 20 del periodo">
              <DataTable
                columns={[
                  { key: 'name', label: 'Producto' },
                  { key: 'quantity', label: 'Cantidad', render: (row) => <span className="tabular-nums">{row.quantity}</span> },
                  { key: 'revenue', label: 'Ingresos', render: (row) => <span className="font-medium tabular-nums">{formatCurrency(row.revenue)}</span> },
                ]}
                data={report.top_products || []}
                emptyText="Sin productos vendidos"
                compact
              />
            </Card>

            <Card title="Métodos de pago" description="Distribución de cobros">
              {(report.payment_methods || []).length === 0 ? <EmptyState title="Sin pagos" description="No hay transacciones en el periodo." /> : (
                <div className="space-y-3">
                  {report.payment_methods.map((method) => (
                    <div key={method.method} className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                      <div className="flex items-center gap-2">
                        <Badge tone="slate">{method.method}</Badge>
                        <span className="text-xs text-slate-500">{method.transactions} transacciones</span>
                      </div>
                      <span className="font-semibold tabular-nums">{formatCurrency(method.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
