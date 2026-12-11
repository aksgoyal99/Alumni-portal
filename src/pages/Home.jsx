import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSchools } from '../lib/useSchools'
import SchoolBadge from '../components/SchoolBadge.jsx'
import { styleFor } from '../lib/schools'

export default function Home() {
  const { schools, loading, error } = useSchools()
  const [stats, setStats] = useState({})

  useEffect(() => {
    supabase.rpc('school_stats').then(({ data }) => {
      const m = {}
      for (const r of data || []) m[r.school_id] = r.approved_count
      setStats(m)
    })
  }, [])

  return (
    <>
      <section className="hero">
        <h1>Welcome back to school</h1>
        <p>
          One alumni network for four schools. Find your school, register as an alumnus,
          and stay connected with your batchmates and teachers.
        </p>
      </section>

      {loading && <p className="muted">Loading schools…</p>}
      {error && <p className="error">Could not load schools: {error}</p>}

      <section className="school-grid">
        {schools.map((s) => (
          <Link key={s.id} to={`/${s.slug}`} className="school-card" style={{ '--accent': styleFor(s.slug).accent }}>
            <SchoolBadge slug={s.slug} />
            <div>
              <h2>{s.name}</h2>
              <p className="muted">{s.city}, {s.state}</p>
              {stats[s.id] > 0 && <p className="small">{stats[s.id]} registered alumni</p>}
            </div>
            <span className="arrow" aria-hidden>›</span>
          </Link>
        ))}
      </section>
    </>
  )
}
