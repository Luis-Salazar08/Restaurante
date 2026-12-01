import { NavLink } from 'react-router-dom'
import {
  BarChart3, Boxes, ChefHat, LayoutDashboard, LogOut, MessageSquare,
  Receipt, Ticket, Users, UtensilsCrossed, X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { ROLES, ROLE_LABELS } from '../../lib/constants'
import { cn, initials } from '../../lib/utils'
import { Button } from '../ui/Button'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: Object.values(ROLES) },
  { to: '/pedidos', label: 'Pedidos', icon: Receipt, roles: [ROLES.ADMIN, ROLES.CASHIER, ROLES.WAITER] },
  { to: '/productos', label: 'Productos y menú', icon: UtensilsCrossed, roles: [ROLES.ADMIN, ROLES.CASHIER] },
  { to: '/mesas', label: 'Mesas', icon: Boxes, roles: [ROLES.ADMIN, ROLES.WAITER] },
  { to: '/cocina', label: 'Cocina (KDS)', icon: ChefHat, roles: [ROLES.ADMIN, ROLES.COOK] },
  { to: '/colas', label: 'Colas y turnos', icon: Ticket, roles: [ROLES.ADMIN, ROLES.CASHIER, ROLES.WAITER] },
  { to: '/chat', label: 'Mensajería', icon: MessageSquare, roles: Object.values(ROLES) },
  { to: '/pagos', label: 'Pagos', icon: Receipt, roles: [ROLES.ADMIN, ROLES.CASHIER] },
  { to: '/reportes', label: 'Reportes', icon: BarChart3, roles: [ROLES.ADMIN, ROLES.CASHIER] },
  { to: '/usuarios', label: 'Usuarios y roles', icon: Users, roles: [ROLES.ADMIN] },
]

export function Sidebar({ open, onClose }) {
  const { profile, role, signOut } = useAuth()
  const links = NAV.filter((item) => item.roles.includes(role))

  return (
    <>
      {open && <button className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={onClose} aria-label="Cerrar menú" />}
      <aside className={cn(
        'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full',
      )}>
        <div className="flex h-16 items-center justify-between gap-2 border-b border-slate-100 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-semibold">Restaurante</p>
              <p className="text-xs text-slate-500">Sistema de gestión</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 lg:hidden" aria-label="Cerrar menú">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="scroll-thin flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Módulos</p>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={onClose}
              className={({ isActive }) => cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                isActive
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" style={{ width: 18, height: 18 }} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <div className="mb-2 flex items-center gap-3 rounded-lg bg-slate-50 p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
              {initials(profile?.full_name || profile?.role)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-800">{profile?.full_name || 'Usuario'}</p>
              <p className="text-xs text-slate-500">{ROLE_LABELS[role] || role}</p>
            </div>
          </div>
          <Button variant="ghost" icon={LogOut} className="w-full justify-start" onClick={signOut}>
            Cerrar sesión
          </Button>
        </div>
      </aside>
    </>
  )
}
