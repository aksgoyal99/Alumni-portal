import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { useSchools } from '../../lib/useSchools'
import { fmtDateTime } from '../../lib/util'
import { Empty } from '../../components/ui.jsx'

export function useEventCounts() {
  const [counts, setCounts] = useState({})
  useEffect(() => {
    supabase.rpc('event_counts').then(({ data }) => setCounts(Object.fromEntries((data || []).map((c) => [c.event_id, c]))))
  }, [])
  return counts
}

export function EventCard({ e, schools, count }) {
  const school = schools.find((s) => s.id === e.school_id)
  return (
    <Link to={`/events/${e.id}`} className="event-card">
      {e.cover_url ? <img src={e.cover_url} alt="" /> : <div className="event-date">
        <b>{new Date(e.starts_at).getDate()}</b>
        <span>{new Date(e.starts_at).toLocaleDateString('en-IN', { month: 'short' })}</span>
      </div>}
      <div>
        <span className="tag muted-tag">{e.event_type} · {e.mode}</span>
        <h3>{e.title}</h3>
        <p className="muted small">{fmtDateTime(e.starts_at)}{e.venue ? ` · ${e.venue}` : ''}</p>
        <p className="small">{school ? school.name : 'All 4 schools'}{count ? ` · ${count.registered} going` : ''}</p>
      </div>
    </Link>
  )
}

// Event list. With a school slug (public school page) shows that school's events plus all-school ones.
export default function Events({ schoolId }) {
  const { mySchoolId } = useAuth()
  const { schools } = useSchools()
  const [events, setEvents] = useState([])
  const [tab, setTab] = useState('upcoming')
  const counts = useEventCounts()
  const sid = schoolId ?? mySchoolId

  useEffect(() => {
    let q = supabase.from('events').select('*')
    if (sid) q = q.or(`school_id.is.null,school_id.eq.${sid}`)
    q.order('starts_at', { ascending: true }).then(({ data }) => setEvents(data || []))
  }, [sid])

  const now = new Date().toISOString()
  const list = tab === 'upcoming' ? events.filter((e) => (e.ends_at || e.starts_at) >= now) : events.filter((e) => (e.ends_at || e.starts_at) < now).reverse()

  return (
    <div>
      {!schoolId && <h1>Events</h1>}
      <div className="tabs">
        <button className={tab === 'upcoming' ? 'tab active' : 'tab'} onClick={() => setTab('upcoming')}>Upcoming</button>
        <button className={tab === 'past' ? 'tab active' : 'tab'} onClick={() => setTab('past')}>Past</button>
      </div>
      {list.length === 0 ? <Empty>{tab === 'upcoming' ? 'No upcoming events yet.' : 'No past events.'}</Empty> : (
        <div className="event-list">{list.map((e) => <EventCard key={e.id} e={e} schools={schools} count={counts[e.id]} />)}</div>
      )}
    </div>
  )
}

export function EventDetail() {
  const { id } = useParams()
  const { user, me, isMember } = useAuth()
  const { schools } = useSchools()
  const [e, setE] = useState(undefined)
  const [mine, setMine] = useState(null)
  const [guests, setGuests] = useState(0)
  const [err, setErr] = useState(null)
  const counts = useEventCounts()

  useEffect(() => {
    supabase.from('events').select('*').eq('id', id).maybeSingle().then(({ data }) => setE(data))
    if (user) supabase.from('event_registrations').select('*').eq('event_id', id).eq('user_id', user.id).maybeSingle().then(({ data }) => setMine(data))
  }, [id, user])

  if (e === undefined) return <p className="muted">Loading…</p>
  if (!e) return <Empty>Event not found.</Empty>
  const past = (e.ends_at || e.starts_at) < new Date().toISOString()
  const school = schools.find((s) => s.id === e.school_id)

  async function register() {
    setErr(null)
    const { data, error } = await supabase.from('event_registrations')
      .insert({ event_id: id, user_id: user.id, alumni_id: me?.id ?? null, guests: Number(guests) }).select().single()
    if (error) setErr(error.message); else setMine(data)
  }
  async function cancel() {
    await supabase.from('event_registrations').delete().eq('id', mine.id)
    setMine(null)
  }
  const calUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.title)}&dates=${toCal(e.starts_at)}/${toCal(e.ends_at || new Date(new Date(e.starts_at).getTime() + 2 * 3600e3).toISOString())}&details=${encodeURIComponent(e.description || '')}&location=${encodeURIComponent(e.venue || e.online_link || '')}`

  return (
    <article className="panel narrow event-detail">
      {e.cover_url && <img className="cover" src={e.cover_url} alt="" />}
      <span className="tag muted-tag">{e.event_type} · {e.mode}</span>
      <h1>{e.title}</h1>
      <p className="muted">{fmtDateTime(e.starts_at)}{e.ends_at ? ` to ${fmtDateTime(e.ends_at)}` : ''}</p>
      <p>{school ? school.name : 'For alumni of all 4 schools'}{counts[id] ? ` · ${counts[id].registered} going` : ''}</p>
      {e.venue && <p><b>Venue:</b> {e.venue}</p>}
      {e.online_link && mine && <p><b>Join link:</b> <a href={e.online_link} target="_blank" rel="noreferrer">{e.online_link}</a></p>}
      {e.description && <div className="prose">{e.description}</div>}
      {e.recording_url && <p><a className="btn ghost" href={e.recording_url} target="_blank" rel="noreferrer">Watch the recording</a></p>}
      {!past && (
        <div className="actions">
          {!user ? <Link className="btn" to="/login">Sign in to register</Link>
            : !isMember ? <p className="muted">Registration opens once your alumni sign-up is approved.</p>
            : mine ? (
              <>
                <span className="status approved">You're registered{mine.guests ? ` (+${mine.guests})` : ''}</span>
                <a className="btn ghost small" href={calUrl} target="_blank" rel="noreferrer">Add to calendar</a>
                <button className="linkish" onClick={cancel}>Cancel</button>
              </>
            ) : e.registration_open ? (
              <>
                <label className="inline">Guests <select value={guests} onChange={(ev) => setGuests(ev.target.value)}>{[0, 1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
                <button className="btn" onClick={register}>Register</button>
              </>
            ) : <span className="muted">Registration is closed.</span>}
        </div>
      )}
      {err && <p className="error">{err}</p>}
      <p className="small"><Link to="/events">← All events</Link></p>
    </article>
  )
}

const toCal = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
