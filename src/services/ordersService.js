import { supabase } from '../lib/supabase'

const uuidOrNull = (value) => (value && value !== '' ? value : null)

export async function listOrders({ status, mode, from, to, limit = 300 } = {}) {
  let query = supabase
    .from('orders')
    .select('*, tables(code), queue_tickets(code, status, ticket_number)')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (status && status !== 'all') query = query.eq('status', status)
  if (mode && mode !== 'all') query = query.eq('mode', mode)
  if (from) query = query.gte('created_at', `${from}T00:00:00`)
  if (to) query = query.lte('created_at', `${to}T23:59:59`)

  const { data, error } = await query
  if (error) throw error
  return data
}

export async function getOrder(orderId) {
  const { data, error } = await supabase
    .from('orders')
    .select(`
      *,
      tables(code, seats),
      queue_tickets(*),
      order_items(
        id, quantity, unit_price, discount, observations,
        products(id, name),
        order_item_addons(id, name, price, quantity)
      ),
      payments(id, amount, method, reference, paid_at)
    `)
    .eq('id', orderId)
    .single()
  if (error) throw error
  return data
}

export async function listKitchenOrders() {
  const { data, error } = await supabase
    .from('orders')
    .select(`
      id, code, mode, status, kitchen_status, priority, observations, created_at,
      tables(code),
      order_items(id, quantity, observations, products(name))
    `)
    .in('kitchen_status', ['pendiente', 'preparando', 'listo'])
    .not('status', 'in', '(cancelado,entregado)')
    .order('created_at', { ascending: true })
    .limit(200)
  if (error) throw error
  return data
}

export async function createOrder(payload) {
  const { data, error } = await supabase.rpc('create_order_with_items', {
    p_customer_name: payload.customerName || null,
    p_customer_phone: payload.customerPhone || null,
    p_mode: payload.mode,
    p_table_id: uuidOrNull(payload.tableId),
    p_observations: payload.observations || null,
    p_discount: Number(payload.discount || 0),
    p_items: payload.items.map((item) => ({
      product_id: item.productId,
      quantity: Number(item.quantity),
      discount: Number(item.discount || 0),
      observations: item.observations || null,
      addons: (item.addons || []).map((addon) => ({
        addon_id: addon.id,
        quantity: Number(addon.quantity || 1),
      })),
    })),
    p_create_ticket: payload.createTicket !== false,
  })
  if (error) throw error
  return data
}

export async function updateOrderStatus(orderId, status) {
  const { data, error } = await supabase.rpc('update_order_status', {
    p_order_id: orderId,
    p_status: status,
  })
  if (error) throw error
  return data
}
