import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { ago, youtubeEmbed } from '../../lib/util'
import { Empty, Field, Msg, Toggle } from '../../components/ui.jsx'

export const TOPICS = ['Career roadmap', 'College admissions', 'Entrance exams', 'Studying abroad', 'Jobs and interviews', 'Starting a business', 'Other']

export default function Mentoring() {
  const [tab, setTab] = useState('qa')
  return (
    <div>
      <h1>Mentoring</h1>
      <p className="muted">Ask seniors for advice, answer juniors' questions, and watch talks from alumni.</p>
      <div className="tabs">
        <button className={tab === 'qa' ? 'tab active' : 'tab'} onClick={() => setTab('qa')}>Questions</button>
        <button className={tab === 'videos' ? 'tab active' : 'tab'} onClick={() => setTab('videos')}>Videos</button>
      </div>
      {tab === 'qa' ? <Questions /> : <Videos />}
    </div>
  )
}

function Questions() {
  const { user, mySchoolId, isGroupAdmin } = useAuth()
  const [qs, setQs] = useState([])
  const [topic, setTopic] = useState('')
  const [open, setOpen] = useState(null)
  async function load() {
    const { data } = await supabase.from('questions').select('*, answers(*)').order('created_at', { ascending: false }).limit(100)
    setQs(data || [])
  }
  useEffect(() => { load() }, [])
  const list = topic ? qs.filter((q) => q.topic === topic) : qs
  return (
    <div>
      <Toggle label="Ask a question">{(close) => <Ask schoolId={mySchoolId} userId={user.id} onDone={() => { close(); load() }} />}</Toggle>
      <select className="filter" value={topic} onChange={(e) => setTopic(e.target.value)}>
        <option value="">All topics</option>{TOPICS.map((t) => <option key={t}>{t}</option>)}
      </select>
      {list.length === 0 ? <Empty>No questions yet.</Empty> : (
        <div className="people">
          {list.map((q) => (
            <div key={q.id} className="person">
              <div className="person-main" onClick={() => setOpen(open === q.id ? null : q.id)}>
                <div>
                  <span className="tag muted-tag">{q.topic}</span>
                  <b>{q.title}</b>
                  <span className="muted small">{q.asker_name} · {ago(q.created_at)} · {q.answers.length} answer{q.answers.length === 1 ? '' : 's'}</span>
                </div>
              </div>
              {open === q.id && (
                <div className="person-more">
                  {q.body && <p className="prose">{q.body}</p>}
                  {q.answers.sort((a, b) => a.created_at.localeCompare(b.created_at)).map((a) => (
                    <div key={a.id} className="answer">
                      <p className="prose">{a.body}</p>
                      <span className="muted small">{a.answerer_name} · {ago(a.created_at)}
                        {(a.answered_by === user.id || isGroupAdmin) && <button className="linkish" onClick={async () => { await supabase.from('answers').delete().eq('id', a.id); load() }}> Delete</button>}
                      </span>
                    </div>
                  ))}
                  <Answer qid={q.id} userId={user.id} onDone={load} />
                  {q.asked_by === user.id && <button className="linkish" onClick={async () => { await supabase.from('questions').delete().eq('id', q.id); load() }}>Delete my question</button>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Ask({ schoolId, userId, onDone }) {
  const [f, setF] = useState({ topic: TOPICS[0], title: '', body: '' })
  const [msg, setMsg] = useState(null)
  async function submit(e) {
    e.preventDefault()
    const { error } = await supabase.from('questions').insert({ ...f, body: f.body || null, school_id: schoolId, asked_by: userId })
    if (error) setMsg({ type: 'error', text: error.message }); else onDone()
  }
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Topic"><select value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select></Field>
      <Field label="Your question *"><input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="More detail"><textarea rows={3} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
      <Msg msg={msg} />
      <button className="btn">Post question</button>
    </form>
  )
}

function Answer({ qid, userId, onDone }) {
  const [body, setBody] = useState('')
  async function submit(e) {
    e.preventDefault()
    if (!body.trim()) return
    const { error } = await supabase.from('answers').insert({ question_id: qid, answered_by: userId, body: body.trim() })
    if (!error) { setBody(''); onDone() }
  }
  return (
    <form className="inline-form" onSubmit={submit}>
      <textarea rows={2} placeholder="Write an answer" value={body} onChange={(e) => setBody(e.target.value)} />
      <button className="btn small">Answer</button>
    </form>
  )
}

export function Videos({ schoolId }) {
  const [videos, setVideos] = useState([])
  useEffect(() => {
    let q = supabase.from('videos').select('*')
    if (schoolId) q = q.or(`school_id.is.null,school_id.eq.${schoolId}`)
    q.order('created_at', { ascending: false }).then(({ data }) => setVideos(data || []))
  }, [schoolId])
  if (videos.length === 0) return <Empty>No videos yet.</Empty>
  return (
    <div className="card-grid">
      {videos.map((v) => {
        const embed = youtubeEmbed(v.video_url)
        return (
          <div key={v.id} className="post-card">
            {embed ? <iframe src={embed} title={v.title} allowFullScreen loading="lazy" /> : <a href={v.video_url} target="_blank" rel="noreferrer">Watch video</a>}
            <b>{v.title}</b>
            <span className="muted small">{[v.speaker, v.topic].filter(Boolean).join(' · ')}</span>
          </div>
        )
      })}
    </div>
  )
}
