import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { getErrorMessage } from '../lib/utils'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)

  const user = session?.user ?? null
  const role = profile?.role ?? null

  const loadProfile = useCallback(async (userId) => {
    if (!supabase || !userId) return null
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, role, avatar_url, phone, active, created_at')
      .eq('id', userId)
      .maybeSingle()

    if (error) throw error
    return data
  }, [])

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false)
      return undefined
    }

    let active = true

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setAuthLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setAuthLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true

    if (!user) {
      setProfile(null)
      setProfileLoading(false)
      return () => { active = false }
    }

    setProfileLoading(true)
    loadProfile(user.id)
      .then((data) => {
        if (active) setProfile(data)
      })
      .catch(() => {
        if (active) setProfile(null)
      })
      .finally(() => {
        if (active) setProfileLoading(false)
      })

    return () => { active = false }
  }, [user?.id, loadProfile])

  const signIn = useCallback(async ({ email, password }) => {
    if (!supabase) throw new Error('Supabase no está configurado')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error(getErrorMessage(error))
    return data
  }, [])

  const signUp = useCallback(async ({ fullName, email, password }) => {
    if (!supabase) throw new Error('Supabase no está configurado')
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    })
    if (error) throw new Error(getErrorMessage(error))
    return data
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw new Error(getErrorMessage(error))
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!user) return
    setProfileLoading(true)
    try {
      setProfile(await loadProfile(user.id))
    } finally {
      setProfileLoading(false)
    }
  }, [user, loadProfile])

  const hasRole = useCallback((allowedRoles) => {
    if (!allowedRoles?.length) return true
    return allowedRoles.includes(role)
  }, [role])

  const value = useMemo(() => ({
    session,
    user,
    profile,
    role,
    loading: authLoading || profileLoading,
    signIn,
    signUp,
    signOut,
    refreshProfile,
    hasRole,
  }), [
    session, user, profile, role, authLoading, profileLoading,
    signIn, signUp, signOut, refreshProfile, hasRole,
  ])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return context
}
