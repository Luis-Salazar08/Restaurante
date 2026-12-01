import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, MessageSquare, Plus, Search, Send, Users } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { Loading, EmptyState } from '../components/ui/Feedback'
import { Input } from '../components/ui/Input'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useRealtime } from '../hooks/useRealtime'
import {
  listConversations, listConversationMembers, listRecentMessages, listMessages,
  createConversation, sendMessage, markConversationRead, listProfiles,
} from '../services/chatService'
import { ROLE_LABELS } from '../lib/constants'
import { cn, formatTime, getErrorMessage, initials } from '../lib/utils'

export function ChatPage() {
  const { user, profile } = useAuth()
  const toast = useToast()
  const [conversations, setConversations] = useState([])
  const [members, setMembers] = useState([])
  const [recentMessages, setRecentMessages] = useState([])
  const [messages, setMessages] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedMembers, setSelectedMembers] = useState([])
  const [title, setTitle] = useState('')
  const [profiles, setProfiles] = useState([])
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    try {
      const [c, m, r] = await Promise.all([
        listConversations(), listConversationMembers(), listRecentMessages(),
      ])
      setConversations(c)
      setMembers(m)
      setRecentMessages(r)
    } catch (err) {
      toast.error(getErrorMessage(err), 'No se pudo cargar la mensajería')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!activeId && conversations.length) setActiveId(conversations[0].id)
  }, [conversations, activeId])

  const openConversation = useCallback(async (conversationId) => {
    setActiveId(conversationId)
    setMessagesLoading(true)
    try {
      setMessages(await listMessages(conversationId))
      await markConversationRead(conversationId)
      setMembers((current) => current.map((member) =>
        member.conversation_id === conversationId && member.user_id === user?.id
          ? { ...member, last_read_at: new Date().toISOString() }
          : member))
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setMessagesLoading(false)
    }
  }, [toast, user?.id])

  useRealtime({
    table: 'messages',
    event: 'INSERT',
    channelName: `chat-messages-${user?.id}`,
    onChange: ({ new: message }) => {
      setRecentMessages((current) => current.some((m) => m.id === message.id) ? current : [message, ...current])
      if (message.conversation_id === activeId) {
        setMessages((current) => current.some((m) => m.id === message.id) ? current : [...current, message])
        markConversationRead(activeId).catch(() => {})
      } else if (message.sender_id !== user?.id) {
        toast.info(message.body?.slice(0, 90), 'Nuevo mensaje')
      }
      load()
    },
  })

  useRealtime({
    table: 'conversations',
    event: '*',
    channelName: 'chat-conversations',
    onChange: () => load(),
  })

  const openCreate = async () => {
    setCreateOpen(true)
    setSelectedMembers([])
    setTitle('')
    try {
      setProfiles((await listProfiles()).filter((item) => item.id !== user?.id))
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleCreate = async (event) => {
    event.preventDefault()
    if (!selectedMembers.length) return
    setSubmitting(true)
    try {
      const created = await createConversation({ title, memberIds: selectedMembers })
      setCreateOpen(false)
      await load()
      setActiveId(created.id)
      await openConversation(created.id)
      toast.success('Conversación creada')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSend = async (event) => {
    event.preventDefault()
    if (!input.trim() || !activeId) return
    const body = input.trim()
    setInput('')
    try {
      const message = await sendMessage(activeId, body, user.id)
      setMessages((current) => [...current, message])
      setRecentMessages((current) => [message, ...current])
    } catch (err) {
      setInput(body)
      toast.error(getErrorMessage(err))
    }
  }

  const membersByConversation = useMemo(() => {
    const map = {}
    members.forEach((member) => {
      if (!map[member.conversation_id]) map[member.conversation_id] = []
      if (member.profiles) map[member.conversation_id].push(member.profiles)
    })
    return map
  }, [members])

  const unreadByConversation = useMemo(() => {
    const map = {}
    conversations.forEach((conversation) => {
      const own = members.find((m) => m.conversation_id === conversation.id && m.user_id === user?.id)
      map[conversation.id] = own
        ? recentMessages.filter((message) =>
            message.conversation_id === conversation.id
            && message.sender_id !== user?.id
            && new Date(message.created_at) > new Date(own.last_read_at)).length
        : 0
    })
    return map
  }, [conversations, members, recentMessages, user?.id])

  const conversationLabel = (conversation) => {
    if (conversation.title) return conversation.title
    const others = (membersByConversation[conversation.id] || []).filter((person) => person.id !== user?.id)
    return others.map((person) => person.full_name || ROLE_LABELS[person.role]).join(', ') || 'Conversación'
  }

  const visibleConversations = conversations.filter((conversation) =>
    conversationLabel(conversation).toLowerCase().includes(search.toLowerCase()))

  const activeConversation = conversations.find((c) => c.id === activeId)
  const activeMessages = [...messages].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Mensajería interna</h1>
          <p className="mt-1 text-sm text-slate-500">Comunicación en tiempo real entre administración, cajeros, cocina y salón.</p>
        </div>
        <Button icon={Plus} onClick={openCreate}>Nueva conversación</Button>
      </header>

      <Card className="overflow-hidden" bodyClassName="p-0">
        <div className="grid min-h-[620px] lg:grid-cols-[320px_1fr]">
          <aside className={cn(
            'flex flex-col border-r border-slate-200',
            activeId ? 'hidden lg:flex' : 'flex',
          )}>
            <div className="border-b border-slate-100 p-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar conversación…" className="input-base pl-9" />
              </div>
            </div>
            <div className="scroll-thin flex-1 overflow-y-auto">
              {loading ? <Loading /> : visibleConversations.length === 0 ? (
                <EmptyState title="Sin conversaciones" description="Crea una para comenzar." icon={MessageSquare} />
              ) : visibleConversations.map((conversation) => {
                const last = recentMessages.find((m) => m.conversation_id === conversation.id)
                const unread = unreadByConversation[conversation.id] || 0
                return (
                  <button
                    key={conversation.id}
                    onClick={() => openConversation(conversation.id)}
                    className={cn(
                      'flex w-full items-start gap-3 border-b border-slate-50 px-4 py-3 text-left transition hover:bg-slate-50',
                      activeId === conversation.id && 'bg-brand-50/60',
                    )}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                      {conversation.is_group ? <Users className="h-4 w-4" /> : <span className="text-xs font-semibold">{initials(conversationLabel(conversation))}</span>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-800">{conversationLabel(conversation)}</p>
                        {last && <span className="shrink-0 text-[10px] text-slate-400">{formatTime(last.created_at)}</span>}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{last?.body || 'Sin mensajes todavía'}</p>
                    </div>
                    {unread > 0 && <span className="mt-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">{unread}</span>}
                  </button>
                )
              })}
            </div>
          </aside>

          <section className={cn('flex min-w-0 flex-col', activeId ? 'flex' : 'hidden lg:flex')}>
            {!activeConversation ? (
              <div className="flex flex-1 items-center justify-center p-8">
                <EmptyState title="Selecciona una conversación" description="O crea una nueva para escribir al equipo." icon={MessageSquare} />
              </div>
            ) : (
              <>
                <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
                  <button className="rounded p-1 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => setActiveId(null)} aria-label="Volver">
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                    {activeConversation.is_group ? <Users className="h-4 w-4" /> : <span className="text-xs font-semibold">{initials(conversationLabel(activeConversation))}</span>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{conversationLabel(activeConversation)}</p>
                    <p className="text-xs text-slate-500">
                      {(membersByConversation[activeConversation.id] || []).length} participantes
                    </p>
                  </div>
                  <Badge tone="emerald" dot>En vivo</Badge>
                </header>

                <div className="scroll-thin flex-1 space-y-4 overflow-y-auto bg-slate-50/60 p-4">
                  {messagesLoading ? <Loading /> : activeMessages.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-slate-500">Sé la primera persona en escribir.</div>
                  ) : activeMessages.map((message, index) => {
                    const own = message.sender_id === user?.id
                    const previous = activeMessages[index - 1]
                    const showDay = !previous || new Date(previous.created_at).toDateString() !== new Date(message.created_at).toDateString()
                    return (
                      <div key={message.id}>
                        {showDay && (
                          <p className="my-3 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            {new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long' }).format(new Date(message.created_at))}
                          </p>
                        )}
                        <div className={cn('flex gap-2', own && 'flex-row-reverse')}>
                          <div className={cn(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold',
                            own ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600',
                          )}>
                            {initials(message.profiles?.full_name || profile?.full_name)}
                          </div>
                          <div className={cn('max-w-[75%]', own && 'text-right')}>
                            {!own && <p className="mb-0.5 text-[11px] font-medium text-slate-600">{message.profiles?.full_name || 'Compañero'}</p>}
                            <div className={cn(
                              'inline-block rounded-2xl px-3.5 py-2 text-left text-sm',
                              own ? 'rounded-br-sm bg-brand-600 text-white' : 'rounded-bl-sm border border-slate-200 bg-white text-slate-700',
                            )}>
                              {message.body}
                            </div>
                            <p className="mt-0.5 text-[10px] text-slate-400">{formatTime(message.created_at)}</p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-100 p-3">
                  <input
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder="Escribe un mensaje…"
                    className="input-base"
                    aria-label="Mensaje"
                  />
                  <Button type="submit" size="icon" icon={Send} disabled={!input.trim()} aria-label="Enviar mensaje" />
                </form>
              </>
            )}
          </section>
        </div>
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Nueva conversación" size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button form="create-conversation-form" type="submit" loading={submitting}>Crear</Button>
          </>
        }>
        <form id="create-conversation-form" onSubmit={handleCreate} className="space-y-4">
          <Input id="conversation-title" label="Título (opcional)" placeholder="Ej. Turno de tarde"
            value={title} onChange={(e) => setTitle(e.target.value)} />
          <div>
            <p className="label-base">Participantes</p>
            <div className="scroll-thin max-h-72 space-y-2 overflow-y-auto rounded-lg border border-slate-200 p-2">
              {profiles.length === 0 && <p className="p-3 text-sm text-slate-500">No hay otros usuarios registrados.</p>}
              {profiles.map((person) => {
                const checked = selectedMembers.includes(person.id)
                return (
                  <label key={person.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50">
                    <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-brand-600"
                      checked={checked}
                      onChange={() => setSelectedMembers((current) => checked ? current.filter((id) => id !== person.id) : [...current, person.id])} />
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600">
                      {initials(person.full_name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{person.full_name || 'Sin nombre'}</span>
                      <span className="block text-xs text-slate-500">{ROLE_LABELS[person.role]}</span>
                    </span>
                  </label>
                )
              })}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
