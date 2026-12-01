import { supabase } from '../lib/supabase'

export async function listProfiles() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, avatar_url, active')
    .eq('active', true)
    .order('full_name')
  if (error) throw error
  return data
}

export async function listConversations() {
  const { data, error } = await supabase
    .from('conversations')
    .select('id, title, is_group, created_at, updated_at')
    .order('updated_at', { ascending: false })
  if (error) throw error
  return data
}

export async function listConversationMembers() {
  const { data, error } = await supabase
    .from('conversation_members')
    .select('conversation_id, user_id, last_read_at, profiles(id, full_name, role, avatar_url)')
  if (error) throw error
  return data
}

export async function listRecentMessages(limit = 500) {
  const { data, error } = await supabase
    .from('messages')
    .select('id, conversation_id, body, sender_id, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}

export async function listMessages(conversationId) {
  const { data, error } = await supabase
    .from('messages')
    .select('id, conversation_id, body, sender_id, created_at, profiles(full_name, role, avatar_url)')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(500)
  if (error) throw error
  return data
}

export async function createConversation({ title, memberIds }) {
  const { data, error } = await supabase.rpc('create_conversation', {
    p_title: title || null,
    p_member_ids: memberIds,
  })
  if (error) throw error
  return data
}

export async function sendMessage(conversationId, body, senderId) {
  const { data, error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, sender_id: senderId, body: body.trim() })
    .select('id, conversation_id, body, sender_id, created_at')
    .single()
  if (error) throw error
  return data
}

export async function markConversationRead(conversationId) {
  const { error } = await supabase.rpc('mark_conversation_read', {
    p_conversation_id: conversationId,
  })
  if (error) throw error
}
