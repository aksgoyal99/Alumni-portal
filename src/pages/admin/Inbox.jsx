import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { ago } from '../../lib/util'
import { Avatar, Empty } from '../../components/ui.jsx'
import { useAdmin } from './AdminShell.jsx'

// Messages alumni sent to the school's alumni office. Replies go back into the same conversation.
export default function Inbox() {
  const { schoolId, mySchools } = useAdmin()
  const { user } = useAuth()
  const [msgs, setMsgs] = useState([])
  const [names, setNames] = useState({})
  const [active, setActive] = useState(null)
  const [text, setText] = useState('')

  const load = useCallback(async () => {
    let q = supabase.from('messages').select('*').not('school_id', 'is', null)
    if (schoolId) q = q.eq('school_id', schoolId)
    const { data } = await q.order('created_at')
    setMsgs(data || [])
    const ids = [...new Set((data || []).map((m) => (m.recipient_id ? m.recipient_id : m.sender_id)))]
    if (ids.length) {
      const { data: n } = await supabase.rpc('member_names', { p_ids: ids })
      setNames(Object.fromEntries((n || []).map((x) => [x.user_id, x])))
    }
  }, [schoolId])
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t) }, [load])

  const threads = useMemo(() => {
    const t = {}
    for (const m of msgs) {
      const who = m.recipient_id ? m.recipient_id : m.sender_id
      const key = `${m.school_id}|${who}`
      ;(t[key] ||= { who, school_id: m.school_id, items: [] }).items.push(m)
    }
    return Object.entries(t).sort((a, b) => b[1].items.at(-1).created_at.localeCompare(a[1].items.at(-1).created_at))
  }, [msgs])

  const cur = threads.find(([k]) => k === active)?.[1]
  useEffect(() => {
    if (!cur) return
    const unread = cur.items.filter((m) => !m.recipient_id && !m.read_at).map((m) => m.id)
    if (unread.length) supabase.from('messages').update({ read_at: new Date().toISOString() }).in('id', unread).then(load)
  }, [active, cur?.items.length]) // eslint-disable-line react-hooks/exhaustive-deps

  async function send(e) {
    e.preventDefault()
    if (!text.trim() || !cur) return
    const { error } = await supabase.from('messages').insert({ sender_id: user.id, recipient_id: cur.who, school_id: cur.school_id, body: text.trim() })
    if (!error) { setText(''); load() }
  }
  const schoolName = (id) => mySchools.find((s) => s.id === id)?.name

  if (!threads.length) return <Empty>No messages from alumni yet.</Empty>
  return (
    <div className={active ? 'chat-wrap chatting' : 'chat-wrap'}>
      <aside className="chat-list">
        {threads.map(([k, t]) => {
          const last = t.items.at(-1)
          const unread = t.items.some((m) => !m.recipient_id && !m.read_at)
          return (
            <button key={k} className={active === k ? 'chat-item active' : 'chat-item'} onClick={() => setActive(k)}>
              <Avatar name={names[t.who]?.full_name} url={names[t.who]?.photo_url} size={38} />
              <span className="who">
                <b>{names[t.who]?.full_name || 'Alumnus'} {unread && <span className="dot" />}</b>
                <span className="muted small">{!schoolId && `${schoolName(t.school_id)} · `}{last.body.slice(0, 50)}</span>
              </span>
            </button>
          )
        })}
      </aside>
      <section className="chat-pane">
        {!cur ? <Empty>Pick a conversation.</Empty> : (
          <>
            <div className="chat-head">
              <button className="linkish back" onClick={() => setActive(null)}>‹ Back</button>
              <b>{names[cur.who]?.full_name}</b>
            </div>
            <div className="chat-body">
              {cur.items.map((m) => (
                <div key={m.id} className={m.recipient_id ? 'bubble mine' : 'bubble'}>
                  {m.recipient_id && m.sender_id !== user.id && <span className="small muted">{m.sender_name}</span>}
                  <p>{m.body}</p>
                  <span className="small muted">{ago(m.created_at)}</span>
                </div>
              ))}
            </div>
            <form className="chat-form" onSubmit={send}>
              <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Reply as the school alumni office" maxLength={4000} />
              <button className="btn">Send</button>
            </form>
          </>
        )}
      </section>
    </div>
  )
}
