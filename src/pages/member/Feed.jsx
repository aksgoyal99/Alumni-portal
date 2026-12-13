import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { fmtDateTime, fmtDate } from '../../lib/util'
import { Empty } from '../../components/ui.jsx'

export default function Feed() {
  const { me, mySchoolId } = useAuth()
  const [events, setEvents] = useState([])
  const [posts, setPosts] = useState([])
  const [jobs, setJobs] = useState([])
  const [vouch, setVouch] = useState([])

  useEffect(() => {
    const schoolFilter = mySchoolId ? `school_id.is.null,school_id.eq.${mySchoolId}` : 'school_id.is.null'
    supabase.from('events').select('*').or(schoolFilter).gte('starts_at', new Date().toISOString()).order('starts_at').limit(3)
      .then(({ data }) => setEvents(data || []))
    supabase.from('posts').select('*').or(schoolFilter).eq('published', true).order('published_at', { ascending: false }).limit(4)
      .then(({ data }) => setPosts(data || []))
    supabase.from('jobs').select('id, title, company, city, job_type').eq('status', 'approved').order('created_at', { ascending: false }).limit(4)
      .then(({ data }) => setJobs(data || []))
    if (me) supabase.rpc('pending_for_vouching').then(({ data }) => setVouch((data || []).filter((v) => !v.vouched)))
  }, [mySchoolId, me])

  async function doVouch(id) {
    await supabase.rpc('vouch_for', { p_alumni: id })
    setVouch((v) => v.filter((x) => x.id !== id))
  }

  return (
    <div className="feed">
      <section className="hero small">
        <h1>Hello{me ? `, ${me.full_name.split(' ')[0]}` : ''}</h1>
        {me && me.profile_completion < 80 && (
          <div className="completion">
            <div className="completion-bar"><span style={{ width: `${me.profile_completion}%` }} /></div>
            <p className="small">Your profile is {me.profile_completion}% complete. <Link to="/me">Add a photo and details</Link> so batchmates can find you.</p>
          </div>
        )}
      </section>

      {vouch.length > 0 && (
        <section className="panel">
          <h2>Do you know them?</h2>
          <p className="muted small">These people from around your batch asked to join. If you know them, vouch for them to help the school approve faster.</p>
          <ul className="simple-list">
            {vouch.map((v) => (
              <li key={v.id}>
                <span><b>{v.full_name}</b> <span className="muted small">Batch {v.passing_year}{v.current_city ? ` · ${v.current_city}` : ''}</span></span>
                <button className="btn small" onClick={() => doVouch(v.id)}>I know them</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="two-col">
        <section className="panel">
          <div className="section-head"><h2>Upcoming events</h2><Link to="/events">All events</Link></div>
          {events.length === 0 ? <Empty>No upcoming events yet.</Empty> : (
            <ul className="simple-list">
              {events.map((e) => (
                <li key={e.id}><Link to={`/events/${e.id}`}><b>{e.title}</b></Link><span className="muted small">{fmtDateTime(e.starts_at)}</span></li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel">
          <div className="section-head"><h2>Latest jobs</h2><Link to="/jobs">All jobs</Link></div>
          {jobs.length === 0 ? <Empty>No jobs posted yet. <Link to="/jobs">Post one</Link></Empty> : (
            <ul className="simple-list">
              {jobs.map((j) => (
                <li key={j.id}><Link to="/jobs"><b>{j.title}</b></Link><span className="muted small">{j.company}{j.city ? ` · ${j.city}` : ''}</span></li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="section-head"><h2>News</h2><Link to="/news">All news</Link></div>
        {posts.length === 0 ? <Empty>No news yet.</Empty> : (
          <div className="card-grid">
            {posts.map((p) => (
              <Link key={p.id} to={`/news/${p.id}`} className="post-card">
                {p.image_url && <img src={p.image_url} alt="" />}
                <span className="tag muted-tag">{p.category === 'story' ? 'Success story' : p.category === 'announcement' ? 'Announcement' : 'News'}</span>
                <b>{p.title}</b>
                <span className="muted small">{fmtDate(p.published_at)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="quick-links">
        <Link to="/directory" className="quick">Find batchmates</Link>
        <Link to="/messages" className="quick">Message the school</Link>
        <Link to="/memories" className="quick">Share old photos</Link>
        <Link to="/mentoring" className="quick">Guide students</Link>
        <Link to="/refer" className="quick">Refer a student</Link>
        <Link to="/businesses" className="quick">List your business</Link>
      </section>
    </div>
  )
}
