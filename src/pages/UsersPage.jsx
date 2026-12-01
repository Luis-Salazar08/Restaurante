import { useCallback, useEffect, useMemo, useState } from 'react'
import { ShieldCheck, UserCog } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { DataTable } from '../components/ui/DataTable'
import { ErrorState } from '../components/ui/Feedback'
import { RoleBadge } from '../components/ui/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useRealtime } from '../hooks/useRealtime'
import { listProfiles, setUserRole, toggleUserActive } from '../services/profilesService'
import { ROLE_LABELS } from '../lib/constants'
import { formatDate, getErrorMessage, initials } from '../lib/utils'

export function UsersPage() {
  const { profile: currentProfile, refreshProfile } = useAuth()
  const toast = useToast()
  const [profiles, setProfiles] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setProfiles(await listProfiles())
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useRealtime({ table: 'profiles', event: '*', channelName: 'users-page', onChange: () => load() })

  const rows = useMemo(() => profiles.filter((person) =>
    !search || `${person.full_name || ''} ${person.role || ''}`.toLowerCase().includes(search.toLowerCase())), [profiles, search])

  const handleRole = async (person, role) => {
    setProfiles((current) => current.map((p) => (p.id === person.id ? { ...p, role } : p)))
    try {
      await setUserRole(person.id, role)
      toast.success(`Rol de ${person.full_name || 'usuario'} actualizado`)
      if (person.id === currentProfile?.id) await refreshProfile()
    } catch (err) {
      toast.error(getErrorMessage(err))
      await load()
    }
  }

  const handleActive = async (person) => {
    setProfiles((current) => current.map((p) => (p.id === person.id ? { ...p, active: !p.active } : p)))
    try {
      await toggleUserActive(person.id, !person.active)
      toast.success('Estado del usuario actualizado')
    } catch (err) {
      toast.error(getErrorMessage(err))
      await load()
    }
  }

  const columns = [
    {
      key: 'user', label: 'Usuario',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
            {initials(row.full_name)}
          </div>
          <div>
            <p className="font-medium text-slate-800">{row.full_name || 'Sin nombre'}</p>
            <p className="text-xs text-slate-500">Desde {formatDate(row.created_at)}</p>
          </div>
        </div>
      ),
    },
    { key: 'role', label: 'Rol actual', render: (row) => <RoleBadge role={row.role} /> },
    {
      key: 'change', label: 'Cambiar rol',
      render: (row) => (
        <select className="input-base h-9 w-auto text-xs" value={row.role}
          onChange={(event) => handleRole(row, event.target.value)} aria-label={`Cambiar rol de ${row.full_name}`}>
          {Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      ),
    },
    {
      key: 'active', label: 'Acceso',
      render: (row) => (
        <button onClick={() => handleActive(row)} title="Activar o desactivar acceso">
          <Badge tone={row.active ? 'emerald' : 'rose'} dot>{row.active ? 'Activo' : 'Inactivo'}</Badge>
        </button>
      ),
    },
  ]

  if (error && profiles.length === 0) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Usuarios y roles</h1>
        <p className="mt-1 text-sm text-slate-500">Controla quién puede acceder a cada módulo del sistema.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card bodyClassName="p-4"><div className="flex items-center gap-3"><UserCog className="h-5 w-5 text-brand-600" /><div><p className="text-sm text-slate-500">Usuarios registrados</p><p className="text-2xl font-semibold">{profiles.length}</p></div></div></Card>
        <Card bodyClassName="p-4"><div className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-emerald-600" /><div><p className="text-sm text-slate-500">Usuarios activos</p><p className="text-2xl font-semibold">{profiles.filter((p) => p.active).length}</p></div></div></Card>
        <Card bodyClassName="p-4"><div className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-violet-600" /><div><p className="text-sm text-slate-500">Administradores</p><p className="text-2xl font-semibold">{profiles.filter((p) => p.role === 'administrador').length}</p></div></div></Card>
      </div>

      <Card>
        <DataTable
          columns={columns}
          data={rows}
          loading={loading}
          search={search}
          onSearchChange={setSearch}
          placeholder="Buscar usuario…"
          emptyText="No hay usuarios registrados"
        />
        <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
          Los nuevos registros se crean con rol <strong>mesero</strong>. Un administrador debe asignar el rol definitivo aquí.
        </p>
      </Card>
    </div>
  )
}
