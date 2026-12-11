import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth.jsx'
import { styleFor } from '../lib/schools'
import SchoolBadge from '../components/SchoolBadge.jsx'
import ProfileFields, { EMPTY_PROFILE } from '../components/ProfileFields.jsx'

const STATUS_TEXT = {
  pending: 'Waiting for approval by your school',
  approved: 'Approved',
  rejected: 'Not approved',
}

export default function MyProfile() {
  const { user, ready, isAdmin } = useAuth()
  const [record, setRecord] = useState(undefined)
  const [form, setForm] = useState(EMPTY_PROFILE)
  const [editing, setEditing] = useState(false)
  const [msg, setMsg] = useState(null)

  useEffect(() => {
    if (!user) return
    supabase.from('alumni').select('*, schools(name, slug)').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => {
        setRecord(data)
        if (data) setForm(toForm(data))
      })
  }, [user])

  if (!ready) return <p className="muted">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (record === undefined) return <p className="muted">Loading…</p>
  if (record === null) {
    return (
      <div className="panel narrow">
        <h1>My profile</h1>
        <p>This account is not registered as an alumnus of any school.</p>
        {isAdmin ? <Link className="btn" to="/admin">Go to Admin</Link> : <Link className="btn" to="/">Pick your school</Link>}
      </div>
    )
  }

  async function save(e) {
    e.preventDefault()
    setMsg(null)
    const patch = {}
    for (const k of Object.keys(EMPTY_PROFILE)) patch[k] = form[k] === '' ? null : form[k]
    patch.passing_year = Number(form.passing_year)
    const { data, error } = await supabase.from('alumni').update(patch).eq('id', record.id)
      .select('*, schools(name, slug)').single()
    if (error) { setMsg({ type: 'error', text: error.message }); return }
    setRecord(data); setEditing(false); setMsg({ type: 'ok', text: 'Saved.' })
  }

  const slug = record.schools?.slug
  return (
    <div className="panel narrow" style={{ '--accent': styleFor(slug).accent }}>
      <div className="form-head">
        <SchoolBadge slug={slug} size={44} />
        <div>
          <p className="eyebrow">{record.schools?.name}</p>
          <h1>{record.full_name}</h1>
        </div>
      </div>
      <p><span className={`status ${record.status}`}>{STATUS_TEXT[record.status]}</span></p>
      {record.status === 'pending' && (
        <p className="muted">Your school's alumni team will check your details. You can still update them below.</p>
      )}
      {record.status === 'rejected' && record.review_note && <p className="muted">Note from school: {record.review_note}</p>}
      {msg && <p className={msg.type}>{msg.text}</p>}

      {editing ? (
        <form className="form" onSubmit={save}>
          <ProfileFields values={form} onChange={setForm} />
          <div className="actions">
            <button className="btn">Save</button>
            <button type="button" className="btn ghost" onClick={() => { setForm(toForm(record)); setEditing(false) }}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <dl className="details">
            <Row k="Email" v={record.email} />
            <Row k="Passed out" v={record.passing_year} />
            <Row k="Last class" v={record.last_class} />
            <Row k="Stream" v={record.stream} />
            <Row k="Mobile" v={record.phone} />
            <Row k="City" v={record.current_city} />
            <Row k="Doing now" v={record.occupation} />
            <Row k="College / company" v={record.organisation} />
            <Row k="Qualification" v={record.higher_education} />
            <Row k="LinkedIn" v={record.linkedin_url} />
          </dl>
          <button className="btn" onClick={() => setEditing(true)}>Edit my details</button>
        </>
      )}
    </div>
  )
}

function Row({ k, v }) {
  return <><dt>{k}</dt><dd>{v || '—'}</dd></>
}

function toForm(r) {
  const f = {}
  for (const k of Object.keys(EMPTY_PROFILE)) f[k] = r[k] == null ? '' : String(r[k])
  return f
}
