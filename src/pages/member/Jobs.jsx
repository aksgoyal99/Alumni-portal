import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { ago, mailLink } from '../../lib/util'
import { Empty, Field, Msg, Toggle } from '../../components/ui.jsx'

const BLANK = { title: '', company: '', job_type: 'Full time', work_mode: 'Onsite', city: '', experience: '', salary: '', description: '', apply_email: '', apply_url: '', audience: 'alumni' }

export default function Jobs() {
  const { user, mySchoolId } = useAuth()
  const [jobs, setJobs] = useState([])
  const [interested, setInterested] = useState(new Set())
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('open')
  const [open, setOpen] = useState(null)

  async function load() {
    const [{ data: j }, { data: i }] = await Promise.all([
      supabase.from('jobs').select('*').order('created_at', { ascending: false }).limit(200),
      supabase.from('job_interests').select('job_id').eq('user_id', user.id),
    ])
    setJobs(j || [])
    setInterested(new Set((i || []).map((x) => x.job_id)))
  }
  useEffect(() => { load() }, [])

  async function toggleInterest(id) {
    if (interested.has(id)) await supabase.from('job_interests').delete().eq('job_id', id).eq('user_id', user.id)
    else await supabase.from('job_interests').insert({ job_id: id, user_id: user.id })
    load()
  }

  const needle = q.toLowerCase()
  const list = jobs.filter((j) => (tab === 'mine' ? j.posted_by === user.id : j.status === 'approved'))
    .filter((j) => !needle || `${j.title} ${j.company} ${j.city}`.toLowerCase().includes(needle))

  return (
    <div>
      <div className="section-head">
        <h1>Jobs and internships</h1>
        <Toggle label="Post a job">{(close) => <PostJob schoolId={mySchoolId} userId={user.id} onDone={() => { close(); load(); setTab('mine') }} />}</Toggle>
      </div>
      <p className="muted">Openings shared by fellow alumni. New posts appear after the school checks them.</p>
      <div className="tabs">
        <button className={tab === 'open' ? 'tab active' : 'tab'} onClick={() => setTab('open')}>Open jobs</button>
        <button className={tab === 'mine' ? 'tab active' : 'tab'} onClick={() => setTab('mine')}>Posted by me</button>
      </div>
      <input className="search" placeholder="Search title, company or city" value={q} onChange={(e) => setQ(e.target.value)} />
      {list.length === 0 ? <Empty>{tab === 'mine' ? "You haven't posted a job yet." : 'No open jobs right now.'}</Empty> : (
        <div className="people">
          {list.map((j) => (
            <div key={j.id} className="person job">
              <div className="person-main" onClick={() => setOpen(open === j.id ? null : j.id)}>
                <div>
                  <b>{j.title}</b>
                  <span className="muted small">{j.company}{j.city ? ` · ${j.city}` : ''} · {j.job_type} · {j.work_mode}</span>
                  <span className="muted small">Posted {ago(j.created_at)}{j.status !== 'approved' ? ` · ${j.status === 'pending' ? 'waiting for school check' : j.status}` : ''}</span>
                </div>
              </div>
              {open === j.id && (
                <div className="person-more">
                  {j.experience && <p><b>Experience:</b> {j.experience}</p>}
                  {j.salary && <p><b>Pay:</b> {j.salary}</p>}
                  {j.description && <p className="prose">{j.description}</p>}
                  <div className="actions">
                    {j.apply_url && <a className="btn small" href={j.apply_url} target="_blank" rel="noreferrer">Apply</a>}
                    {j.apply_email && <a className="btn small ghost" href={mailLink(j.apply_email, `Application: ${j.title}`)}>Email</a>}
                    {j.posted_by !== user.id && <button className="btn small ghost" onClick={() => toggleInterest(j.id)}>{interested.has(j.id) ? '✓ Interested' : "I'm interested"}</button>}
                    {j.posted_by === user.id && j.status !== 'closed' && <button className="linkish" onClick={async () => { await supabase.from('jobs').update({ status: 'closed' }).eq('id', j.id); load() }}>Mark as filled</button>}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function PostJob({ schoolId, userId, onDone }) {
  const [f, setF] = useState(BLANK)
  const [msg, setMsg] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    if (!f.apply_email && !f.apply_url) return setMsg({ type: 'error', text: 'Add an email or a link where people can apply.' })
    const row = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v === '' ? null : v]))
    const { error } = await supabase.from('jobs').insert({ ...row, school_id: schoolId, posted_by: userId, status: 'pending' })
    if (error) setMsg({ type: 'error', text: error.message }); else onDone()
  }
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Job title *"><input required value={f.title} onChange={set('title')} /></Field>
      <Field label="Company *"><input required value={f.company} onChange={set('company')} /></Field>
      <div className="row">
        <Field label="Type"><select value={f.job_type} onChange={set('job_type')}>{['Full time', 'Part time', 'Internship', 'Contract', 'Freelance'].map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Where"><select value={f.work_mode} onChange={set('work_mode')}>{['Onsite', 'Remote', 'Hybrid'].map((x) => <option key={x}>{x}</option>)}</select></Field>
      </div>
      <div className="row">
        <Field label="City"><input value={f.city} onChange={set('city')} /></Field>
        <Field label="Experience"><input placeholder="e.g. 0-2 years" value={f.experience} onChange={set('experience')} /></Field>
      </div>
      <Field label="Pay (optional)"><input value={f.salary} onChange={set('salary')} /></Field>
      <Field label="About the role"><textarea rows={4} value={f.description} onChange={set('description')} /></Field>
      <div className="row">
        <Field label="Apply by email"><input type="email" value={f.apply_email} onChange={set('apply_email')} /></Field>
        <Field label="or apply link"><input type="url" placeholder="https://" value={f.apply_url} onChange={set('apply_url')} /></Field>
      </div>
      <Field label="Open to"><select value={f.audience} onChange={set('audience')}><option value="alumni">Alumni</option><option value="students">Current students</option><option value="both">Both</option></select></Field>
      <Msg msg={msg} />
      <button className="btn">Send for school check</button>
    </form>
  )
}
