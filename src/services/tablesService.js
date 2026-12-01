import { supabase } from '../lib/supabase'

export async function listTables() {
  const { data, error } = await supabase
    .from('tables')
    .select('*')
    .order('code')
  if (error) throw error
  return data
}

export async function createTable(payload) {
  const { data, error } = await supabase.from('tables').insert(payload).select().single()
  if (error) throw error
  return data
}

export async function updateTable(id, payload) {
  const { data, error } = await supabase.from('tables').update(payload).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function deleteTable(id) {
  const { error } = await supabase.from('tables').delete().eq('id', id)
  if (error) throw error
}

export async function setTableStatus(id, status) {
  return updateTable(id, { status })
}

export async function listTableOrders(tableId) {
  const { data, error } = await supabase
    .from('orders')
    .select('id, code, status, mode, total, created_at, customer_name')
    .eq('table_id', tableId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data
}
