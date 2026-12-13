import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from './supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [roles, setRoles] = useState([]) // admin rows: { id, school_id }
  const [me, setMe] = useState(null) // own alumni record
  const [ready, setReady] = useState(false)

  const load = useCallback(async (sess) => {
    if (!sess) { setRoles([]); setMe(null); return }
    const [{ data: r }, { data: a }] = await Promise.all([
      supabase.from('admins').select('id, school_id').eq('user_id', sess.user.id),
      supabase.from('alumni').select('*').eq('user_id', sess.user.id).maybeSingle(),
    ])
    setRoles(r || [])
    setMe(a || null)
    supabase.rpc('touch_last_seen').then(() => {})
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await load(data.session)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess)
      setTimeout(() => load(sess), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [load])

  const isGroupAdmin = roles.some((r) => r.school_id === null)
  const adminSchoolIds = roles.filter((r) => r.school_id).map((r) => r.school_id)
  const isAdmin = roles.length > 0
  const isApproved = me?.status === 'approved'

  const value = {
    session, user: session?.user ?? null, ready, roles, isAdmin, isGroupAdmin, adminSchoolIds,
    me, isApproved, isMember: isApproved || isAdmin,
    mySchoolId: me?.school_id ?? adminSchoolIds[0] ?? null,
    canManage: (schoolId) => (schoolId ? isGroupAdmin || adminSchoolIds.includes(schoolId) : isGroupAdmin),
    refresh: () => load(session),
    signOut: () => supabase.auth.signOut(),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
