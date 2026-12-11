import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from './supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [roles, setRoles] = useState([]) // admin rows: { id, school_id }
  const [ready, setReady] = useState(false)

  const loadRoles = useCallback(async (sess) => {
    if (!sess) { setRoles([]); return }
    const { data } = await supabase.from('admins').select('id, school_id').eq('user_id', sess.user.id)
    setRoles(data || [])
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadRoles(data.session)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess)
      // defer to avoid calling Supabase inside the auth callback
      setTimeout(() => loadRoles(sess), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadRoles])

  const isGroupAdmin = roles.some((r) => r.school_id === null)
  const adminSchoolIds = roles.filter((r) => r.school_id).map((r) => r.school_id)
  const isAdmin = roles.length > 0

  const value = {
    session, user: session?.user ?? null, ready, roles, isAdmin, isGroupAdmin, adminSchoolIds,
    signOut: () => supabase.auth.signOut(),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
