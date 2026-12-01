export const ROLES = {
  ADMIN: 'administrador',
  CASHIER: 'cajero',
  COOK: 'cocinero',
  WAITER: 'mesero',
}

export const ROLE_LABELS = {
  administrador: 'Administrador',
  cajero: 'Cajero',
  cocinero: 'Cocinero',
  mesero: 'Mesero',
}

export const ROLE_BADGE_TONE = {
  administrador: 'violet',
  cajero: 'blue',
  cocinero: 'amber',
  mesero: 'emerald',
}

export const ORDER_STATUSES = [
  { value: 'pendiente', label: 'Pendiente', tone: 'amber' },
  { value: 'confirmado', label: 'Confirmado', tone: 'blue' },
  { value: 'en_preparacion', label: 'En preparación', tone: 'orange' },
  { value: 'listo', label: 'Listo', tone: 'emerald' },
  { value: 'en_camino', label: 'En camino', tone: 'indigo' },
  { value: 'entregado', label: 'Entregado', tone: 'slate' },
  { value: 'cancelado', label: 'Cancelado', tone: 'rose' },
]

export const ORDER_MODES = [
  { value: 'mesa', label: 'Mesa' },
  { value: 'recojo', label: 'Recojo' },
  { value: 'delivery', label: 'Delivery' },
]

export const PAYMENT_METHODS = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'tarjeta', label: 'Tarjeta' },
  { value: 'transferencia', label: 'Transferencia' },
]

export const TABLE_STATUSES = [
  { value: 'disponible', label: 'Disponible', tone: 'emerald' },
  { value: 'ocupada', label: 'Ocupada', tone: 'rose' },
  { value: 'reservada', label: 'Reservada', tone: 'amber' },
  { value: 'limpieza', label: 'Limpieza', tone: 'slate' },
]

export const TICKET_STATUSES = [
  { value: 'esperando', label: 'Esperando', tone: 'amber' },
  { value: 'llamado', label: 'Llamado', tone: 'blue' },
  { value: 'atendido', label: 'Atendido', tone: 'emerald' },
  { value: 'cancelado', label: 'Cancelado', tone: 'slate' },
]

export const KITCHEN_COLUMNS = [
  { value: 'pendiente', label: 'Pendiente', tone: 'amber' },
  { value: 'preparando', label: 'Preparando', tone: 'orange' },
  { value: 'listo', label: 'Listo', tone: 'emerald' },
]

export const ALL_ROLES = Object.values(ROLES)

export const STATUS_MAP = Object.fromEntries(ORDER_STATUSES.map((s) => [s.value, s]))
export const MODE_MAP = Object.fromEntries(ORDER_MODES.map((m) => [m.value, m]))
export const TABLE_STATUS_MAP = Object.fromEntries(TABLE_STATUSES.map((s) => [s.value, s]))
export const TICKET_STATUS_MAP = Object.fromEntries(TICKET_STATUSES.map((s) => [s.value, s]))
