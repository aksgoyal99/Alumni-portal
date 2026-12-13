import { useEffect, useState } from 'react'
import { supabase } from './supabase'

let cache = null

export function useSchools() {
  const [schools, setSchools] = useState(cache || [])
  const [loading, setLoading] = useState(!cache)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (cache) return
    supabase.from('schools').select('*').order('sort_order').then(({ data, error }) => {
      if (error) setError(error.message)
      else { cache = data; setSchools(data) }
      setLoading(false)
    })
  }, [])

  return { schools, loading, error }
}

// Call after editing a school so the next page load picks up the change.
export function clearSchoolsCache() { cache = null }
