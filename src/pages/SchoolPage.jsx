import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSchools } from '../lib/useSchools'
import { useAuth } from '../lib/auth.jsx'
import SchoolBadge from '../components/SchoolBadge.jsx'
import { styleFor } from '../lib/schools'
import NotFound from './NotFound.jsx'
import { Avatar } from '../components/ui.jsx'
import { EventCard, useEventCounts } from './member/Events.jsx'
import { ReferralForm } from './member/Refer.jsx'
import { fmtDate } from '../lib/util'

export default function SchoolPage() {
  const { slug } = useParams()
  const { schools, loading } = useSchools()
  const { user } = useAuth()
  const [summary, setSummary] = useState(null)
  const [events, setEvents] = useState([])
  const [posts, setPosts] = useState([])
  const counts = useEventCounts()
  const school = schools.find((s) => s.slug === slug)

  useEffect(() => {
    if (!school) return
    supabase.rpc('public_school_summary', { p_slug: slug }).then(({ data }) => setSummary(data))
    supabase.from('events').select('*').or(`school_id.is.null,school_id.eq.${school.id}`).gte('starts_at', new Date().toISOString())
      .order('starts_at').limit(3).then(({ data }) => setEvents(data || []))
    supabase.from('posts').select('id, title, category, published_at, image_url').eq('published', true).or(`school_id.is.null,school_id.eq.${school.id}`)
      .order('published_at', { ascending: false }).limit(3).then(({ data }) => setPosts(data || []))
  }, [school, slug])
  const count = summary?.total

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
          <p className="muted">{school.tagline || `${school.city}, ${school.state}`}</p>
        </div>
      </section>

      <section className="panel">
        <h2>Once a {school.name.split(',')[0]} student, always part of the family</h2>
        {school.about && <p>{school.about}</p>}
        <p>
          Register as an alumnus of {school.name} to reconnect with your batch, hear about reunions
          and school news, and help current students with guidance on colleges and careers.
        </p>
        {count > 0 && <p className="small">{count} alumni in {summary.cities} cities and {summary.countries} countries.</p>}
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

      {summary?.notable?.length > 0 && (
        <section className="panel">
          <h2>Alumni we're proud of</h2>
          <div className="notable-row">
            {summary.notable.map((n, i) => (
              <div key={i} className="notable">
                <Avatar name={n.name} url={n.photo_url} size={56} slug={slug} />
                <b>{n.name}</b>
                <span className="muted small">{[n.designation, n.company || n.college].filter(Boolean).join(', ')}{n.passing_year ? ` · Batch ${n.passing_year}` : ''}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {events.length > 0 && (
        <section>
          <h2>Coming up</h2>
          <div className="event-list">{events.map((e) => <EventCard key={e.id} e={e} schools={schools} count={counts[e.id]} />)}</div>
        </section>
      )}

      {posts.length > 0 && (
        <section>
          <h2>News</h2>
          <div className="card-grid">
            {posts.map((p) => (
              <Link key={p.id} to={`/news/${p.id}`} className="post-card">
                {p.image_url && <img src={p.image_url} alt="" />}
                <b>{p.title}</b>
                <span className="muted small">{fmtDate(p.published_at)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="two-col">
        <section>
          <h2>Admissions enquiry</h2>
          <p className="muted">Looking for a school for your child? Leave your details and the admissions office will call you.</p>
          <ReferralForm schoolId={school.id} userId={user?.id} title="Send an enquiry" />
        </section>
        <section>
          {school.google_review_url && (
            <div className="panel">
              <h3>Loved your years here?</h3>
              <p className="muted small">A short review helps other families find us.</p>
              <a className="btn ghost" href={school.google_review_url} target="_blank" rel="noreferrer">Review us on Google</a>
            </div>
          )}
          <div className="actions">
            {school.website_url && <a href={school.website_url} target="_blank" rel="noreferrer">School website</a>}
            {school.facebook_url && <a href={school.facebook_url} target="_blank" rel="noreferrer">Facebook</a>}
            {school.instagram_url && <a href={school.instagram_url} target="_blank" rel="noreferrer">Instagram</a>}
            {school.linkedin_url && <a href={school.linkedin_url} target="_blank" rel="noreferrer">LinkedIn</a>}
          </div>
        </section>
      </div>

      <p className="small"><Link to="/">← All schools</Link></p>
    </div>
  )
}
