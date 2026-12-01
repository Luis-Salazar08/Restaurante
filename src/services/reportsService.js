import { supabase } from '../lib/supabase'

export async function getDashboardStats(from, to) {
  const args = {}
  if (from) args.p_from = `${from}T00:00:00`
  if (to) args.p_to = `${to}T23:59:59`
  const { data, error } = await supabase.rpc('get_dashboard_stats', args)
  if (error) throw error
  return data || {}
}

export async function getSalesReport(from, to) {
  const { data, error } = await supabase.rpc('get_sales_report', {
    p_from: from,
    p_to: to,
  })
  if (error) throw error
  return data || {}
}
