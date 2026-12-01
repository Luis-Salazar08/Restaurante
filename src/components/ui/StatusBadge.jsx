import { Badge } from './Badge'
import {
  ORDER_STATUSES, TABLE_STATUSES, TICKET_STATUSES, ROLE_LABELS, ROLE_BADGE_TONE,
} from '../../lib/constants'

const ORDER_MAP = Object.fromEntries(ORDER_STATUSES.map((s) => [s.value, s]))
const TABLE_MAP = Object.fromEntries(TABLE_STATUSES.map((s) => [s.value, s]))
const TICKET_MAP = Object.fromEntries(TICKET_STATUSES.map((s) => [s.value, s]))

export function OrderStatusBadge({ status }) {
  const item = ORDER_MAP[status] || { label: status, tone: 'slate' }
  return <Badge tone={item.tone} dot>{item.label}</Badge>
}

export function TableStatusBadge({ status }) {
  const item = TABLE_MAP[status] || { label: status, tone: 'slate' }
  return <Badge tone={item.tone} dot>{item.label}</Badge>
}

export function TicketStatusBadge({ status }) {
  const item = TICKET_MAP[status] || { label: status, tone: 'slate' }
  return <Badge tone={item.tone} dot>{item.label}</Badge>
}

export function RoleBadge({ role }) {
  return <Badge tone={ROLE_BADGE_TONE[role] || 'slate'}>{ROLE_LABELS[role] || role || '—'}</Badge>
}
