import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, ChefHat, LockKeyhole, Mail, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { getErrorMessage } from '../lib/utils'

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-1/2 flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600">
            <ChefHat className="h-6 w-6" />
          </div>
          <div>
            <p className="font-semibold">Restaurante</p>
            <p className="text-sm text-slate-400">Sistema integral de gestión</p>
          </div>
        </div>
        <div className="max-w-md">
          <h2 className="text-4xl font-semibold leading-tight">Todo tu restaurante, en una sola pantalla.</h2>
          <p className="mt-4 text-slate-400">
            Pedidos, cocina, mesas, colas, mensajería, pagos y reportes sincronizados en tiempo real.
          </p>
        </div>
        <p className="text-xs text-slate-500">Acceso restringido al equipo autorizado.</p>
      </div>

      <div className="flex w-full items-center justify-center bg-slate-50 px-5 py-10 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h1 className="text-2xl font-semibold">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

export function LoginPage() {
  const { signIn, session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (session) return <Navigate to={location.state?.from?.pathname || '/'} replace />

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await signIn(form)
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Iniciar sesión" subtitle="Ingresa con tu cuenta de trabajo para continuar.">
      <form onSubmit={handleSubmit} className="card-base space-y-4 p-6">
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <Input
          id="email"
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          required
          placeholder="nombre@restaurante.com"
          icon={Mail}
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
        />
        <Input
          id="password"
          label="Contraseña"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
          value={form.password}
          onChange={(event) => setForm({ ...form, password: event.target.value })}
        />
        <Button type="submit" className="w-full" size="lg" loading={loading} icon={LockKeyhole}>
          Ingresar al sistema
        </Button>
        <p className="text-center text-sm text-slate-500">
          ¿No tienes cuenta? <Link to="/registro" className="font-medium text-brand-600 hover:text-brand-700">Solicitar acceso</Link>
        </p>
      </form>
    </AuthShell>
  )
}

export function RegisterPage() {
  const { signUp } = useAuth()
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    if (form.password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres')
    if (form.password !== form.confirm) return setError('Las contraseñas no coinciden')
    setLoading(true)
    try {
      const data = await signUp(form)
      setSuccess(data.session
        ? 'Tu cuenta fue creada. Un administrador debe asignarte el rol correcto.'
        : 'Revisa tu correo para confirmar la cuenta. Después un administrador asignará tu rol.')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Crear cuenta" subtitle="El registro crea una cuenta con rol de mesero pendiente de aprobación.">
      <form onSubmit={handleSubmit} className="card-base space-y-4 p-6">
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
          </div>
        )}
        {success && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div>
        )}
        <Input id="fullName" label="Nombre completo" required placeholder="Ana Pérez"
          value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <Input id="email" label="Correo electrónico" type="email" required autoComplete="email"
          placeholder="nombre@restaurante.com" value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input id="password" label="Contraseña" type="password" required minLength={6}
          autoComplete="new-password" value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <Input id="confirm" label="Confirmar contraseña" type="password" required minLength={6}
          autoComplete="new-password" value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        <Button type="submit" className="w-full" size="lg" loading={loading} icon={User}>
          Crear cuenta
        </Button>
        <Link to="/login" className="flex items-center justify-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" /> Volver al inicio de sesión
        </Link>
      </form>
    </AuthShell>
  )
}
