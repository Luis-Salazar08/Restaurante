import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

/**
 * Suscripción Realtime con limpieza automática.
 * filter: 'order_id=eq.<uuid>' (opcional).
 */
export function useRealtime({ table, event = '*', filter, onChange, enabled = true, channelName }) {
  const callbackRef = useRef(onChange)

  useEffect(() => {
    callbackRef.current = onChange
  }, [onChange])

  useEffect(() => {
    if (!enabled || !supabase || !table) return undefined

    const config = { schema: 'public', table, event }
    if (filter) config.filter = filter

    const channel = supabase
      .channel(channelName || `rt-${table}-${filter || 'all'}-${Date.now()}`)
      .on('postgres_changes', config, (payload) => callbackRef.current?.(payload))
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [table, event, filter, enabled, channelName])
}
