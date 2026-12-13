import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { downloadCsv, fmtDateTime, uploadPhoto } from '../../lib/util'
import { Empty, Field, Msg, Toggle } from '../../components/ui.jsx'
import { useAdmin } from './AdminShell.jsx'

const TYPES = ['Alumni meet', 'Reunion', 'Webinar', 'Career talk', 'Sports', 'Cultural', 'Other']
const toLocal = (d) => (d ? new Date(new Date(d).getTime() - new Date(d).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')

export default function AdminEvents() {
  const { schoolId, schools } = useAdmin()
  const [events, setEvents] = useState([])
  const [open, setOpen] = useState(null)
  const [editing, setEditing] = useState(null)
  const load = useCallback(async () => {
    let q = supabase.from('events').select('*, event_registrations(count)')
    if (schoolId) q = q.or(`school_id.is.null,school_id.eq.${schoolId}`)
    const { data } = await q.order('starts_at', { ascending: false })
    setEvents(data || [])
  }, [schoolId])
  useEffect(() => { load() }, [load])
  const name = (id) => (id ? schools.find((s) => s.id === id)?.name : 'All schools')
  return (
    <div>
      <Toggle label="Create an event">{(close) => <EventForm schoolId={schoolId} onDone={() => { close(); load() }} />}</Toggle>
      {events.length === 0 ? <Empty>No events yet.</Empty> : (
        <ul className="alumni-list">
          {events.map((e) => (
            <li key={e.id} className="alumni-item">
              <button className="alumni-summary" onClick={() => setOpen(open === e.id ? null : e.id)}>
                <div className="who">
                  <b>{e.title}</b>
                  <span className="muted small">{fmtDateTime(e.starts_at)} · {name(e.school_id)} · {e.event_registrations?.[0]?.count ?? 0} registered</span>
                </div>
              </button>
              {open === e.id && (
                <div className="alumni-detail">
                  {editing === e.id ? <EventForm event={e} schoolId={e.school_id} onDone={() => { setEditing(null); load() }} />
                    : <div className="actions">
                        <button className="btn small ghost" onClick={() => setEditing(e.id)}>Edit</button>
                        <button className="btn small ghost" onClick={async () => { await supabase.from('events').update({ registration_open: !e.registration_open }).eq('id', e.id); load() }}>{e.registration_open ? 'Close registration' : 'Open registration'}</button>
                        <button className="btn small danger" onClick={async () => { if (window.confirm('Delete this event and its registrations?')) { await supabase.from('events').delete().eq('id', e.id); load() } }}>Delete</button>
                      </div>}
                  <Registrations event={e} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Registrations({ event }) {
  const [rows, setRows] = useState([])
  const load = useCallback(() => supabase.from('event_registrations').select('*, alumni(full_name, passing_year, email, phone)').eq('event_id', event.id).order('created_at')
    .then(({ data }) => setRows(data || [])), [event.id])
  useEffect(() => { load() }, [load])
  async function mark(r) {
    await supabase.from('event_registrations').update({ attended: !r.attended }).eq('id', r.id)
    load()
  }
  if (!rows.length) return <p className="muted small">No registrations yet.</p>
  return (
    <div>
      <div className="section-head">
        <h3>Registrations ({rows.length}, {rows.filter((r) => r.attended).length} attended)</h3>
        <button className="btn small ghost" onClick={() => downloadCsv(`registrations-${event.title}.csv`, rows.map((r) => ({ ...r.alumni, guests: r.guests, attended: r.attended ? 'yes' : 'no' })), ['full_name', 'passing_year', 'email', 'phone', 'guests', 'attended'])}>Download</button>
      </div>
      <ul className="simple-list">
        {rows.map((r) => (
          <li key={r.id}>
            <label className="check"><input type="checkbox" checked={r.attended} onChange={() => mark(r)} /> {r.alumni?.full_name || 'Staff member'} {r.alumni?.passing_year ? `(${r.alumni.passing_year})` : ''}{r.guests ? ` +${r.guests}` : ''}</label>
          </li>
        ))}
      </ul>
    </div>
  )
}

function EventForm({ event, schoolId, onDone }) {
  const { user } = useAuth()
  const [f, setF] = useState(() => ({
    title: event?.title || '', event_type: event?.event_type || TYPES[0], mode: event?.mode || 'offline',
    venue: event?.venue || '', online_link: event?.online_link || '', starts_at: toLocal(event?.starts_at), ends_at: toLocal(event?.ends_at),
    description: event?.description || '', capacity: event?.capacity ?? '', recording_url: event?.recording_url || '', cover_url: event?.cover_url || '',
  }))
  const [msg, setMsg] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function cover(e) {
    const file = e.target.files[0]; if (!file) return
    try { setF({ ...f, cover_url: await uploadPhoto(file, user.id, 'events') }) } catch (err) { setMsg({ type: 'error', text: err.message }) }
  }
  async function submit(e) {
    e.preventDefault()
    const row = { ...f, starts_at: new Date(f.starts_at).toISOString(), ends_at: f.ends_at ? new Date(f.ends_at).toISOString() : null, capacity: f.capacity === '' ? null : Number(f.capacity) }
    for (const k of ['venue', 'online_link', 'description', 'recording_url', 'cover_url']) if (!row[k]) row[k] = null
    const { error } = event
      ? await supabase.from('events').update(row).eq('id', event.id)
      : await supabase.from('events').insert({ ...row, school_id: schoolId, created_by: user.id })
    if (error) setMsg({ type: 'error', text: error.message }); else onDone()
  }
  return (
    <form className="form" onSubmit={submit}>
      {!event && <p className="muted small">{schoolId ? 'For this school only.' : 'For alumni of all four schools.'}</p>}
      <Field label="Title *"><input required value={f.title} onChange={set('title')} /></Field>
      <div className="two">
        <Field label="Type"><select value={f.event_type} onChange={set('event_type')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Format"><select value={f.mode} onChange={set('mode')}><option value="offline">In person</option><option value="online">Online</option><option value="hybrid">Both</option></select></Field>
      </div>
      <div className="two">
        <Field label="Starts *"><input required type="datetime-local" value={f.starts_at} onChange={set('starts_at')} /></Field>
        <Field label="Ends"><input type="datetime-local" value={f.ends_at} onChange={set('ends_at')} /></Field>
      </div>
      {f.mode !== 'online' && <Field label="Venue"><input value={f.venue} onChange={set('venue')} /></Field>}
      {f.mode !== 'offline' && <Field label="Online link" hint="Shown only to people who register"><input type="url" value={f.online_link} onChange={set('online_link')} /></Field>}
      <Field label="Details"><textarea rows={4} value={f.description} onChange={set('description')} /></Field>
      <div className="two">
        <Field label="Seats (optional)"><input type="number" min="1" value={f.capacity} onChange={set('capacity')} /></Field>
        <Field label="Recording link (after the event)"><input type="url" value={f.recording_url} onChange={set('recording_url')} /></Field>
      </div>
      <Field label="Cover picture"><input type="file" accept="image/*" onChange={cover} /></Field>
      {f.cover_url && <img className="thumb" src={f.cover_url} alt="" />}
      <Msg msg={msg} />
      <button className="btn">{event ? 'Save' : 'Create event'}</button>
    </form>
  )
}
