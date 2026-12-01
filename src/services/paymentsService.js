import { supabase } from '../lib/supabase'

export async function listPayments({ from, to, limit = 300 } = {}) {
  let query = supabase
    .from('payments')
    .select('*, orders(code, customer_name, total), profiles(full_name)')
    .order('paid_at', { ascending: false })
    .limit(limit)
  if (from) query = query.gte('paid_at', `${from}T00:00:00`)
  if (to) query = query.lte('paid_at', `${to}T23:59:59`)

  const { data, error } = await query
  if (error) throw error
  return data
}

export async function registerPayment({ orderId, amount, method, reference }) {
  const { data, error } = await supabase.rpc('register_payment', {
    p_order_id: orderId,
    p_method: method,
    p_amount: Number(amount),
    p_reference: reference || null,
  })
  if (error) throw error
  return data
}

export async function listPayableOrders() {
  const { data, error } = await supabase
    .from('orders')
    .select('id, code, total, payment_status, customer_name, status, created_at')
    .neq('status', 'cancelado')
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return data
}
