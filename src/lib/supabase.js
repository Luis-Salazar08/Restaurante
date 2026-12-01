import { createClient } from '@supabase/supabase-js'

const url = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

export const STORAGE_BUCKET = 'product-images'

export const supabaseConfig = {
  url,
  anonKey,
  isConfigured: Boolean(url && anonKey && /^https?:\/\//.test(url)),
}

export const supabase = supabaseConfig.isConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: { eventsPerSecond: 10 },
      },
    })
  : null

export function getSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado. Revisa el archivo .env.local.')
  }
  return supabase
}
