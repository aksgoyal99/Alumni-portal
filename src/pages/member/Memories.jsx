import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { uploadPhoto } from '../../lib/util'
import { Empty, Msg } from '../../components/ui.jsx'

export default function Memories() {
  const [albums, setAlbums] = useState(null)
  useEffect(() => {
    supabase.from('albums').select('*, album_photos(count)').order('year', { ascending: false, nullsFirst: false }).then(({ data }) => setAlbums(data || []))
  }, [])
  if (!albums) return <p className="muted">Loading…</p>
  return (
    <div>
      <h1>Memories</h1>
      <p className="muted">School photo albums. Add your own old photos to any album.</p>
      {albums.length === 0 ? <Empty>No albums yet. Your school will add them soon.</Empty> : (
        <div className="card-grid">
          {albums.map((a) => (
            <Link key={a.id} to={`/memories/${a.id}`} className="post-card">
              {a.cover_url ? <img src={a.cover_url} alt="" /> : <div className="album-ph">📷</div>}
              <b>{a.title}</b>
              <span className="muted small">{a.year ? `${a.year} · ` : ''}{a.album_photos?.[0]?.count ?? 0} photos</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export function Album() {
  const { id } = useParams()
  const { user, canManage } = useAuth()
  const [album, setAlbum] = useState(null)
  const [photos, setPhotos] = useState([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [view, setView] = useState(null)

  async function load() {
    const [{ data: a }, { data: p }] = await Promise.all([
      supabase.from('albums').select('*').eq('id', id).maybeSingle(),
      supabase.from('album_photos').select('*').eq('album_id', id).order('created_at'),
    ])
    setAlbum(a); setPhotos(p || [])
  }
  useEffect(() => { load() }, [id])

  async function add(e) {
    const files = [...e.target.files]
    if (!files.length) return
    setBusy(true); setMsg(null)
    try {
      for (const f of files) {
        const url = await uploadPhoto(f, user.id, 'albums')
        const { error } = await supabase.from('album_photos').insert({ album_id: id, url, uploaded_by: user.id })
        if (error) throw error
      }
      setMsg({ type: 'success', text: `${files.length} photo${files.length > 1 ? 's' : ''} added.` })
      load()
    } catch (err) { setMsg({ type: 'error', text: err.message }) }
    setBusy(false); e.target.value = ''
  }
  async function remove(p) {
    await supabase.from('album_photos').delete().eq('id', p.id)
    setView(null); load()
  }

  if (!album) return <p className="muted">Loading…</p>
  return (
    <div>
      <p className="small"><Link to="/memories">← All albums</Link></p>
      <h1>{album.title}</h1>
      {album.description && <p className="muted">{album.description}</p>}
      <label className="btn upload">{busy ? 'Uploading…' : 'Add photos'}<input type="file" accept="image/*" multiple hidden disabled={busy} onChange={add} /></label>
      <Msg msg={msg} />
      {photos.length === 0 ? <Empty>No photos yet. Be the first to add one.</Empty> : (
        <div className="photo-grid">
          {photos.map((p) => <button key={p.id} onClick={() => setView(p)}><img src={p.url} alt={p.caption || ''} loading="lazy" /></button>)}
        </div>
      )}
      {view && (
        <div className="lightbox" onClick={() => setView(null)}>
          <img src={view.url} alt="" />
          {(view.uploaded_by === user.id || canManage(album.school_id)) && (
            <button className="btn small ghost" onClick={(e) => { e.stopPropagation(); remove(view) }}>Remove photo</button>
          )}
        </div>
      )}
    </div>
  )
}
