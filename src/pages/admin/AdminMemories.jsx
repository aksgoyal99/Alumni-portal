import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { Empty, Field, Msg, Toggle } from '../../components/ui.jsx'
import { TOPICS } from '../member/Mentoring.jsx'
import { useAdmin } from './AdminShell.jsx'

export default function AdminMemories() {
  const { schoolId } = useAdmin()
  const { user } = useAuth()
  const [albums, setAlbums] = useState([])
  const [videos, setVideos] = useState([])
  const load = useCallback(async () => {
    const scope = (q) => (schoolId ? q.eq('school_id', schoolId) : q)
    const [{ data: a }, { data: v }] = await Promise.all([
      scope(supabase.from('albums').select('*, album_photos(count)')).order('created_at', { ascending: false }),
      scope(supabase.from('videos').select('*')).order('created_at', { ascending: false }),
    ])
    setAlbums(a || []); setVideos(v || [])
  }, [schoolId])
  useEffect(() => { load() }, [load])

  return (
    <div className="two-col">
      <section>
        <h2>Photo albums</h2>
        {!schoolId ? <p className="muted">Pick a school at the top to add albums.</p> : (
          <Toggle label="New album">{(close) => <AlbumForm schoolId={schoolId} userId={user.id} onDone={() => { close(); load() }} />}</Toggle>
        )}
        {albums.length === 0 ? <Empty>No albums yet.</Empty> : (
          <ul className="simple-list">
            {albums.map((a) => (
              <li key={a.id}>
                <Link to={`/memories/${a.id}`}><b>{a.title}</b></Link> <span className="muted small">{a.year || ''} · {a.album_photos?.[0]?.count ?? 0} photos</span>{' '}
                <button className="linkish" onClick={async () => { if (window.confirm('Delete this album and all its photos?')) { await supabase.from('albums').delete().eq('id', a.id); load() } }}>Delete</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2>Mentoring videos</h2>
        <Toggle label="Add a video">{(close) => <VideoForm schoolId={schoolId} userId={user.id} onDone={() => { close(); load() }} />}</Toggle>
        {videos.length === 0 ? <Empty>No videos yet.</Empty> : (
          <ul className="simple-list">
            {videos.map((v) => (
              <li key={v.id}>
                <a href={v.video_url} target="_blank" rel="noreferrer"><b>{v.title}</b></a> <span className="muted small">{v.speaker}</span>{' '}
                <button className="linkish" onClick={async () => { await supabase.from('videos').delete().eq('id', v.id); load() }}>Delete</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function AlbumForm({ schoolId, userId, onDone }) {
  const [f, setF] = useState({ title: '', year: '', description: '' })
  const [msg, setMsg] = useState(null)
  async function submit(e) {
    e.preventDefault()
    const { error } = await supabase.from('albums').insert({ title: f.title, year: f.year ? Number(f.year) : null, description: f.description || null, school_id: schoolId, created_by: userId })
    if (error) setMsg({ type: 'error', text: error.message }); else onDone()
  }
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Album name *"><input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Annual Day 2015" /></Field>
      <Field label="Year"><input type="number" min="1950" max="2100" value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })} /></Field>
      <Field label="About"><textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      <Msg msg={msg} />
      <button className="btn">Create album</button>
      <p className="hint">After creating it, open the album to add photos.</p>
    </form>
  )
}

function VideoForm({ schoolId, userId, onDone }) {
  const [f, setF] = useState({ title: '', video_url: '', speaker: '', topic: TOPICS[0], description: '' })
  const [msg, setMsg] = useState(null)
  async function submit(e) {
    e.preventDefault()
    const { error } = await supabase.from('videos').insert({ ...f, description: f.description || null, school_id: schoolId, created_by: userId })
    if (error) setMsg({ type: 'error', text: error.message }); else onDone()
  }
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Title *"><input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="YouTube or video link *"><input required type="url" value={f.video_url} onChange={(e) => setF({ ...f, video_url: e.target.value })} /></Field>
      <div className="two">
        <Field label="Speaker"><input value={f.speaker} onChange={(e) => setF({ ...f, speaker: e.target.value })} placeholder="Name (batch)" /></Field>
        <Field label="Topic"><select value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select></Field>
      </div>
      <Msg msg={msg} />
      <button className="btn">Add video</button>
    </form>
  )
}
