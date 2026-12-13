import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { downloadCsv, fmtDate } from '../../lib/util'
import { OCCUPATIONS, passingYears } from '../../lib/schools'
import { Empty, Field, Msg } from '../../components/ui.jsx'
import { useAdmin } from './AdminShell.jsx'

const BLANK = { subject: '', body: '', audience: { years: [], city: '', occupation: '', login: '' } }

// Email broadcasts: write, pick who gets it, see the count. Sending needs an email service
// to be connected first, so "Ready to send" only queues it.
export default function Broadcasts() {
  const { schoolId, school } = useAdmin()
  const { user } = useAuth()
  const [list, setList] = useState([])
  const [f, setF] = useState(BLANK)
  const [editingId, setEditingId] = useState(null)
  const [count, setCount] = useState(null)
  const [msg, setMsg] = useState(null)

  const load = useCallback(async () => {
    let q = supabase.from('broadcasts').select('*')
    q = schoolId ? q.eq('school_id', schoolId) : q.is('school_id', null)
    const { data } = await q.order('created_at', { ascending: false })
    setList(data || [])
  }, [schoolId])
  useEffect(() => { load() }, [load])

  const audienceKey = JSON.stringify(f.audience)
  useEffect(() => {
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc('broadcast_audience', { p_school: schoolId, p_audience: f.audience })
      setCount(data ? data.length : null)
    }, 300)
    return () => clearTimeout(t)
  }, [audienceKey, schoolId]) // eslint-disable-line react-hooks/exhaustive-deps

  const setA = (k, v) => setF({ ...f, audience: { ...f.audience, [k]: v } })
  async function save(status) {
    setMsg(null)
    if (!f.subject.trim() || !f.body.trim()) return setMsg({ type: 'error', text: 'Add a subject and a message.' })
    const row = { subject: f.subject, body: f.body, audience: f.audience, status, recipient_count: count }
    const { error } = editingId ? await supabase.from('broadcasts').update(row).eq('id', editingId)
      : await supabase.from('broadcasts').insert({ ...row, school_id: schoolId, created_by: user.id, ...(status === 'approved' ? { approved_by: user.id } : {}) })
    if (error) return setMsg({ type: 'error', text: error.message })
    setF(BLANK); setEditingId(null)
    setMsg({ type: 'ok', text: status === 'draft' ? 'Saved as a draft.' : 'Marked ready. It will go out once the email service is switched on.' })
    load()
  }
  async function exportList() {
    const { data } = await supabase.rpc('broadcast_audience', { p_school: schoolId, p_audience: f.audience })
    downloadCsv('email-list.csv', data || [], ['full_name', 'email'])
  }
  const years = passingYears()

  return (
    <div className="two-col wide-left">
      <div className="panel form">
        <h2>New email to alumni</h2>
        <p className="muted small">Goes to {school ? school.name : 'all four schools'}' approved alumni who have an email address.</p>
        <Field label="Subject"><input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
        <Field label="Message" hint="Write {name} to put each person's first name."><textarea rows={8} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
        <h3>Who gets it</h3>
        <Field label="Batches (leave empty for all)">
          <select multiple size={5} value={f.audience.years} onChange={(e) => setA('years', [...e.target.selectedOptions].map((o) => o.value))}>
            {years.map((y) => <option key={y} value={String(y)}>{y}</option>)}
          </select>
        </Field>
        <div className="two">
          <Field label="City contains"><input value={f.audience.city} onChange={(e) => setA('city', e.target.value)} /></Field>
          <Field label="Doing now"><select value={f.audience.occupation} onChange={(e) => setA('occupation', e.target.value)}><option value="">Anyone</option>{OCCUPATIONS.map((o) => <option key={o}>{o}</option>)}</select></Field>
        </div>
        <Field label="Login"><select value={f.audience.login} onChange={(e) => setA('login', e.target.value)}><option value="">Everyone</option><option value="yes">Only those who have logged in</option><option value="no">Only those who haven't logged in yet</option></select></Field>
        <p><b>{count ?? '…'}</b> people will get this email. <button type="button" className="linkish" onClick={exportList}>Download this list</button></p>
        <Msg msg={msg} />
        <div className="actions">
          <button className="btn ghost" onClick={() => save('draft')}>Save draft</button>
          <button className="btn" onClick={() => save('approved')}>Mark ready to send</button>
        </div>
        <p className="hint">Emails are not sent yet. Sending switches on once an email service is connected to the portal.</p>
      </div>
      <div>
        <h2>Earlier emails</h2>
        {list.length === 0 ? <Empty>None yet.</Empty> : (
          <ul className="simple-list">
            {list.map((b) => (
              <li key={b.id}>
                <b>{b.subject}</b> <span className="tag muted-tag">{{ draft: 'Draft', approved: 'Ready to send', sending: 'Sending', sent: 'Sent', failed: 'Failed' }[b.status]}</span>
                <div className="muted small">{fmtDate(b.created_at)} · {b.recipient_count ?? '?'} people{b.status === 'sent' ? ` · ${b.sent_count} delivered` : ''}</div>
                {['draft', 'approved'].includes(b.status) && (
                  <span className="small">
                    <button className="linkish" onClick={() => { setF({ subject: b.subject, body: b.body, audience: { ...BLANK.audience, ...b.audience } }); setEditingId(b.id) }}>Edit</button>{' '}
                    <button className="linkish" onClick={async () => { await supabase.from('broadcasts').delete().eq('id', b.id); load() }}>Delete</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
