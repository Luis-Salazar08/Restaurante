import { Link } from 'react-router-dom'
import { ArrowLeft, ShieldAlert } from 'lucide-react'
import { Button } from '../components/ui/Button'

export function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <div className="card-base max-w-md p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50">
          <ShieldAlert className="h-6 w-6 text-amber-600" />
        </div>
        <h1 className="text-xl font-semibold">Sin permisos</h1>
        <p className="mt-2 text-sm text-slate-600">Tu rol no tiene acceso a este módulo. Solicita un cambio de rol a un administrador.</p>
        <Link to="/" className="mt-5 inline-block"><Button icon={ArrowLeft}>Volver al dashboard</Button></Link>
      </div>
    </div>
  )
}

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
      <div className="card-base max-w-md p-8">
        <p className="text-5xl font-semibold text-slate-300">404</p>
        <h1 className="mt-2 text-xl font-semibold">Página no encontrada</h1>
        <p className="mt-2 text-sm text-slate-600">La ruta que buscas no existe o fue movida.</p>
        <Link to="/" className="mt-5 inline-block"><Button icon={ArrowLeft}>Volver al dashboard</Button></Link>
      </div>
    </div>
  )
}
