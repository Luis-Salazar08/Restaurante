import { supabase } from '../lib/supabase'

export async function listTickets() {
  const { data, error } = await supabase
    .from('queue_tickets')
    .select('*, orders(code, customer_name, mode, status, total)')
    .gte('created_at', new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString())
    .order('ticket_number', { ascending: false })
    .limit(200)
  if (error) throw error
  return data
}

export async function getPublicBoard() {
  const { data, error } = await supabase
    .from('public_queue_board')
    .select('code, ticket_number, status, created_at, called_at, estimated_minutes')
    .order('ticket_number', { ascending: true })
  if (error) throw error
  return data
}

export async function callNextTicket() {
  const { data, error } = await supabase.rpc('call_next_ticket')
  if (error) throw error
  return data
}

export async function completeTicket(ticketId, status) {
  const { data, error } = await supabase.rpc('complete_ticket', {
    p_ticket_id: ticketId,
    p_status: status,
  })
  if (error) throw error
  return data
}
