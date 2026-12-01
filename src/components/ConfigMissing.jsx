import { AlertTriangle } from 'lucide-react'

export function ConfigMissing() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="card-base w-full max-w-lg p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50">
          <AlertTriangle className="h-6 w-6 text-amber-600" />
        </div>
        <h1 className="text-xl font-semibold">Configura Supabase para continuar</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Copia <code className="rounded bg-slate-100 px-1.5 py-0.5">.env.example</code> como
          <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5">.env.local</code> y completa la URL y la clave
          anon de tu proyecto. Después reinicia el servidor de desarrollo.
        </p>
        <p className="mt-4 text-xs text-slate-500">
          Nunca uses la clave <strong>service_role</strong> en el frontend.
        </p>
      </div>
    </div>
  )
}
