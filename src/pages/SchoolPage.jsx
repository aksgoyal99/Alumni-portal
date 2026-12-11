import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSchools } from '../lib/useSchools'
import { useAuth } from '../lib/auth.jsx'
import SchoolBadge from '../components/SchoolBadge.jsx'
import { styleFor } from '../lib/schools'
import NotFound from './NotFound.jsx'

export default function SchoolPage() {
  const { slug } = useParams()
  const { schools, loading } = useSchools()
  const { user } = useAuth()
  const [count, setCount] = useState(null)
  const school = schools.find((s) => s.slug === slug)

  useEffect(() => {
    if (!school) return
    supabase.rpc('school_stats').then(({ data }) => {
      const r = (data || []).find((x) => x.school_id === school.id)
      setCount(r ? r.approved_count : 0)
    })
  }, [school])

  if (loading) return <p className="muted">Loading…</p>
  if (!school) return <NotFound />

  const accent = styleFor(slug).accent
  return (
    <div style={{ '--accent': accent }}>
      <section className="school-hero">
        <SchoolBadge slug={slug} size={72} />
        <div>
          <p className="eyebrow">Alumni Network</p>
          <h1>{school.name}</h1>
          <p className="muted">{school.city}, {school.state}</p>
        </div>
      </section>

      <section className="panel">
        <h2>Once a {school.name.split(',')[0]} student, always part of the family</h2>
        <p>
          Register as an alumnus of {school.name} to reconnect with your batch, hear about reunions
          and school news, and help current students with guidance on colleges and careers.
        </p>
        {count > 0 && <p className="small">{count} alumni have joined so far.</p>}
        <div className="actions">
          {user ? (
            <Link className="btn" to="/me">Go to my profile</Link>
          ) : (
            <>
              <Link className="btn" to={`/${slug}/register`}>Register as alumni</Link>
              <Link className="btn ghost" to={`/login?school=${slug}`}>I have already registered</Link>
            </>
          )}
        </div>
      </section>

      <section className="feature-row">
        <div className="feature">
          <h3>Stay in touch</h3>
          <p>Keep your details up to date so the school and your batchmates can reach you.</p>
        </div>
        <div className="feature">
          <h3>Reunions and events</h3>
          <p>Be the first to know about batch reunions, annual days and alumni meets.</p>
        </div>
        <div className="feature">
          <h3>Give back</h3>
          <p>Share your college and career journey to guide the students who follow you.</p>
        </div>
      </section>

      <p className="small"><Link to="/">← All schools</Link></p>
    </div>
  )
}
