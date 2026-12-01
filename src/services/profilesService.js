import { supabase } from '../lib/supabase'

export async function listProfiles() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, avatar_url, phone, active, created_at')
    .order('full_name')
  if (error) throw error
  return data
}

export async function setUserRole(userId, role) {
  const { data, error } = await supabase.rpc('set_user_role', {
    p_user_id: userId,
    p_role: role,
  })
  if (error) throw error
  return data
}

export async function toggleUserActive(userId, active) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ active })
    .eq('id', userId)
    .select('id, full_name, role, active')
    .single()
  if (error) throw error
  return data
}

export async function updateOwnProfile(userId, payload) {
  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select()
    .single()
  if (error) throw error
  return data
}
