import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { ago } from '../../lib/util'
import { Avatar, Empty } from '../../components/ui.jsx'

// Conversations: "office" = messages with the school's alumni office (school_id set);
// otherwise a one-to-one chat with another member (school_id empty).
export default function Messages() {
  const { user, mySchoolId } = useAuth()
  const [params, setParams] = useSearchParams()
  const [msgs, setMsgs] = useState([])
  const [names, setNames] = useState({})
  const [active, setActive] = useState(null) // 'office' or user id
  const [text, setText] = useState('')
  const [err, setErr] = useState(null)
  const endRef = useRef(null)

  const load = useCallback(async () => {
    const { data } = await supabase.from('messages').select('*')
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`).order('created_at')
    setMsgs(data || [])
    const ids = [...new Set((data || []).filter((m) => !m.school_id).map((m) => (m.sender_id === user.id ? m.recipient_id : m.sender_id)))]
    if (ids.length) {
      const { data: n } = await supabase.rpc('member_names', { p_ids: ids })
      setNames((prev) => ({ ...prev, ...Object.fromEntries((n || []).map((x) => [x.user_id, x])) }))
    }
  }, [user.id])

  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t) }, [load])

  // Open a chat from the directory (?to=<alumni id>)
  useEffect(() => {
    const to = params.get('to')
    if (!to) return
    supabase.rpc('alumni_user', { p_alumni: to }).then(({ data }) => {
      if (data?.[0]) {
        setNames((prev) => ({ ...prev, [data[0].user_id]: data[0] }))
        setActive(data[0].user_id)
      }
      setParams({}, { replace: true })
    })
  }, [params, setParams])

  const threads = useMemo(() => {
    const t = {}
    for (const m of msgs) {
      const key = m.school_id ? 'office' : m.sender_id === user.id ? m.recipient_id : m.sender_id
      ;(t[key] ||= []).push(m)
    }
    return t
  }, [msgs, user.id])

  const thread = active ? threads[active] || [] : []
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [thread.length, active])

  useEffect(() => {
    const unread = thread.filter((m) => m.recipient_id === user.id && !m.read_at).map((m) => m.id)
    if (unread.length) supabase.from('messages').update({ read_at: new Date().toISOString() }).in('id', unread).then(() => {})
  }, [thread, user.id])

  async function send(e) {
    e.preventDefault()
    if (!text.trim()) return
    setErr(null)
    const row = active === 'office'
      ? { sender_id: user.id, school_id: mySchoolId, body: text.trim() }
      : { sender_id: user.id, recipient_id: active, body: text.trim() }
    const { error } = await supabase.from('messages').insert(row)
    if (error) { setErr(error.message); return }
    setText('')
    load()
  }

  const label = (k) => (k === 'office' ? 'School alumni office' : names[k]?.full_name || 'Member')
  const keys = Object.keys(threads).sort((a, b) => threads[b].at(-1).created_at.localeCompare(threads[a].at(-1).created_at))
  if (!keys.includes('office')) keys.unshift('office')
  if (active && !keys.includes(active)) keys.unshift(active)

  return (
    <div className={active ? 'chat-wrap chatting' : 'chat-wrap'}>
      <aside className="chat-list">
        <h1>Messages</h1>
        {keys.map((k) => {
          const last = threads[k]?.at(-1)
          const unread = (threads[k] || []).some((m) => m.recipient_id === user.id && !m.read_at)
          return (
            <button key={k} className={active === k ? 'chat-item active' : 'chat-item'} onClick={() => setActive(k)}>
              <Avatar name={label(k)} url={names[k]?.photo_url} size={38} />
              <span className="who">
                <b>{label(k)} {unread && <span className="dot" />}</b>
                <span className="muted small">{last ? last.body.slice(0, 50) : 'Ask the school anything'}</span>
              </span>
            </button>
          )
        })}
      </aside>
      <section className="chat-pane">
        {!active ? <Empty>Pick a conversation, or message someone from the directory.</Empty> : (
          <>
            <div className="chat-head">
              <button className="linkish back" onClick={() => setActive(null)}>‹ Back</button>
              <b>{label(active)}</b>
            </div>
            <div className="chat-body">
              {thread.length === 0 && <Empty>No messages yet. Say hello!</Empty>}
              {thread.map((m) => (
                <div key={m.id} className={m.sender_id === user.id ? 'bubble mine' : 'bubble'}>
                  {m.school_id && m.sender_id !== user.id && <span className="small muted">{m.sender_name}</span>}
                  <p>{m.body}</p>
                  <span className="small muted">{ago(m.created_at)}</span>
                </div>
              ))}
              <div ref={endRef} />
            </div>
            <form className="chat-form" onSubmit={send}>
              <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message" maxLength={4000} />
              <button className="btn">Send</button>
            </form>
            {err && <p className="error">{err}</p>}
          </>
        )}
      </section>
    </div>
  )
}
