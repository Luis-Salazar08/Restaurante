import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Check, ExternalLink, Menu, Ticket } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useRealtime } from '../../hooks/useRealtime'
import { useToast } from '../../context/ToastContext'
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '../../services/notificationsService'
import { ROLE_LABELS } from '../../lib/constants'
import { cn, initials, timeAgo } from '../../lib/utils'
import { Button } from '../ui/Button'

export function Topbar({ onMenuClick }) {
  const { user, profile, role } = useAuth()
  const toast = useToast()
  const [notifications, setNotifications] = useState([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const panelRef = useRef(null)

  const load = async () => {
    try {
      setNotifications(await listNotifications())
    } catch (error) {
      toast.error(error.message, 'No se pudieron cargar notificaciones')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [user?.id])

  useRealtime({
    table: 'notifications',
    event: 'INSERT',
    enabled: Boolean(user),
    channelName: `notifications-${user?.id}`,
    onChange: ({ new: record }) => {
      setNotifications((current) => [record, ...current].slice(0, 30))
      if (record.title) toast.info(record.body || record.title, record.title)
    },
  })

  useRealtime({
    table: 'notifications',
    event: 'UPDATE',
    enabled: Boolean(user),
    channelName: `notifications-updates-${user?.id}`,
    onChange: ({ new: record }) => {
      setNotifications((current) => current.map((item) => (item.id === record.id ? record : item)))
    },
  })

  useEffect(() => {
    const handleClick = (event) => {
      if (panelRef.current && !panelRef.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const unread = notifications.filter((item) => !item.read)

  const handleRead = async (item) => {
    setNotifications((current) => current.map((n) => (n.id === item.id ? { ...n, read: true } : n)))
    try {
      await markNotificationRead(item.id)
      if (item.data?.order_id) window.location.hash = `#pedido-${item.data.order_id}`
      if (item.data?.conversation_id) window.location.hash = `#chat-${item.data.conversation_id}`
    } catch (error) {
      toast.error(error.message)
    }
  }

  const handleReadAll = async () => {
    const previous = notifications
    setNotifications((current) => current.map((n) => ({ ...n, read: true })))
    try {
      await markAllNotificationsRead(unread.map((n) => n.id))
    } catch (error) {
      setNotifications(previous)
      toast.error(error.message)
    }
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Abrir menú"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="hidden sm:block">
          <p className="text-xs text-slate-500">Panel de gestión</p>
          <p className="text-sm font-semibold text-slate-800">Operación del día</p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <Link to="/turnos-publicos" target="_blank" rel="noreferrer" className="hidden sm:block">
          <Button variant="secondary" size="sm" icon={ExternalLink} iconRight={Ticket}>
            Pantalla pública
          </Button>
        </Link>

        <div className="relative" ref={panelRef}>
          <button
            onClick={() => setOpen((value) => !value)}
            className="relative rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="Notificaciones"
          >
            <Bell className="h-5 w-5" />
            {unread.length > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                {unread.length > 9 ? '9+' : unread.length}
              </span>
            )}
          </button>

          {open && (
            <div className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <p className="text-sm font-semibold">Notificaciones</p>
                {unread.length > 0 && (
                  <button onClick={handleReadAll} className="text-xs font-medium text-brand-600 hover:text-brand-700">
                    Marcar todas como leídas
                  </button>
                )}
              </div>
              <div className="scroll-thin max-h-96 overflow-y-auto">
                {loading ? (
                  <p className="px-4 py-6 text-center text-sm text-slate-500">Cargando…</p>
                ) : notifications.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-slate-500">No hay notificaciones</p>
                ) : notifications.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleRead(item)}
                    className={cn(
                      'flex w-full gap-3 border-b border-slate-50 px-4 py-3 text-left transition hover:bg-slate-50',
                      !item.read && 'bg-brand-50/40',
                    )}
                  >
                    <span className={cn(
                      'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                      item.read ? 'bg-slate-200' : 'bg-brand-500',
                    )} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">{item.title}</span>
                      <span className="block truncate text-xs text-slate-500">{item.body || '—'}</span>
                      <span className="mt-0.5 block text-[11px] text-slate-400">{timeAgo(item.created_at)}</span>
                    </span>
                    {item.read && <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-300" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3">
          <div className="hidden text-right sm:block">
            <p className="text-xs font-medium text-slate-800">{profile?.full_name || 'Usuario'}</p>
            <p className="text-[11px] text-slate-500">{ROLE_LABELS[role] || role}</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-white">
            {initials(profile?.full_name || role)}
          </div>
        </div>
      </div>
    </header>
  )
}
