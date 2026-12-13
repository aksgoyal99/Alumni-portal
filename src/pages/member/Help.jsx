import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { fmtDate } from '../../lib/util'
import { Field, Msg } from '../../components/ui.jsx'

export default function Help() {
  const { user, me } = useAuth()
  const [list, setList] = useState([])
  const [f, setF] = useState({ subject: '', body: '', priority: 'Normal' })
  const [msg, setMsg] = useState(null)
  const load = () => supabase.from('grievances').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).then(({ data }) => setList(data || []))
  useEffect(() => { load() }, [])
  async function submit(e) {
    e.preventDefault()
    if (!me) return setMsg({ type: 'error', text: 'Only alumni can raise a request here.' })
    const { error } = await supabase.from('grievances').insert({ ...f, school_id: me.school_id, user_id: user.id })
    if (error) return setMsg({ type: 'error', text: error.message })
    setF({ subject: '', body: '', priority: 'Normal' }); setMsg({ type: 'success', text: 'Sent. You can follow it below.' }); load()
  }
  return (
    <div className="two-col">
      <form className="form panel" onSubmit={submit}>
        <h1>Help and requests</h1>
        <p className="muted">Need a document, a correction, or have a concern? Tell the school here. For a quick chat, use Messages.</p>
        <Field label="Subject *"><input required value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
        <Field label="Details *"><textarea required rows={4} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
        <Field label="How urgent"><select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}><option>Low</option><option>Normal</option><option>High</option></select></Field>
        <Msg msg={msg} />
        <button className="btn">Send to school</button>
      </form>
      <div>
        <h2>Your requests</h2>
        {list.length === 0 ? <p className="muted">None yet.</p> : (
          <ul className="simple-list">
            {list.map((g) => (
              <li key={g.id}>
                <b>{g.subject}</b> <span className={`tag ${g.status === 'Resolved' ? 'ok' : ''}`}>{g.status}</span>
                <div className="muted small">{fmtDate(g.created_at)}</div>
                {g.resolution && <div className="small">School's reply: {g.resolution}</div>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
