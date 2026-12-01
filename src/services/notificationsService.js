import { supabase } from '../lib/supabase'

export async function listNotifications(limit = 30) {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, title, body, type, data, read, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}

export async function markNotificationRead(id) {
  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', id)
  if (error) throw error
}

export async function markAllNotificationsRead(ids) {
  if (!ids?.length) return
  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .in('id', ids)
  if (error) throw error
}
