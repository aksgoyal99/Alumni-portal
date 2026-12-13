import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { fmtDate, uploadPhoto } from '../../lib/util'
import { Empty, Field, Msg, Toggle } from '../../components/ui.jsx'
import { useAdmin } from './AdminShell.jsx'

export default function AdminNews() {
  const { schoolId } = useAdmin()
  const [posts, setPosts] = useState([])
  const [editing, setEditing] = useState(null)
  const load = useCallback(async () => {
    let q = supabase.from('posts').select('*')
    if (schoolId) q = q.or(`school_id.is.null,school_id.eq.${schoolId}`)
    const { data } = await q.order('published_at', { ascending: false })
    setPosts(data || [])
  }, [schoolId])
  useEffect(() => { load() }, [load])
  return (
    <div>
      <Toggle label="Write a post">{(close) => <PostForm schoolId={schoolId} onDone={() => { close(); load() }} />}</Toggle>
      {posts.length === 0 ? <Empty>No posts yet.</Empty> : (
        <ul className="alumni-list">
          {posts.map((p) => (
            <li key={p.id} className="alumni-item">
              <div className="alumni-summary">
                <div className="who">
                  <b>{p.title}</b>
                  <span className="muted small">{p.category} · {fmtDate(p.published_at)}{p.published ? '' : ' · hidden'}{p.school_id ? '' : ' · all schools'}</span>
                </div>
                <span className="when">
                  <button className="linkish" onClick={() => setEditing(editing === p.id ? null : p.id)}>Edit</button>{' '}
                  <button className="linkish" onClick={async () => { if (window.confirm('Delete this post?')) { await supabase.from('posts').delete().eq('id', p.id); load() } }}>Delete</button>
                </span>
              </div>
              {editing === p.id && <div className="alumni-detail"><PostForm post={p} schoolId={p.school_id} onDone={() => { setEditing(null); load() }} /></div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function PostForm({ post, schoolId, onDone }) {
  const { user } = useAuth()
  const [f, setF] = useState({ category: post?.category || 'news', title: post?.title || '', body: post?.body || '', image_url: post?.image_url || '', published: post?.published ?? true })
  const [msg, setMsg] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  async function image(e) {
    const file = e.target.files[0]; if (!file) return
    try { setF({ ...f, image_url: await uploadPhoto(file, user.id, 'posts') }) } catch (err) { setMsg({ type: 'error', text: err.message }) }
  }
  async function submit(e) {
    e.preventDefault()
    const row = { ...f, image_url: f.image_url || null }
    const { error } = post ? await supabase.from('posts').update(row).eq('id', post.id)
      : await supabase.from('posts').insert({ ...row, school_id: schoolId, created_by: user.id })
    if (error) setMsg({ type: 'error', text: error.message }); else onDone()
  }
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Kind"><select value={f.category} onChange={set('category')}><option value="news">News</option><option value="announcement">Announcement</option><option value="story">Alumni success story</option></select></Field>
      <Field label="Title *"><input required value={f.title} onChange={set('title')} /></Field>
      <Field label="Text *"><textarea required rows={6} value={f.body} onChange={set('body')} /></Field>
      <Field label="Picture"><input type="file" accept="image/*" onChange={image} /></Field>
      {f.image_url && <img className="thumb" src={f.image_url} alt="" />}
      <label className="check"><input type="checkbox" checked={f.published} onChange={set('published')} /> Show on the portal and the school page</label>
      <Msg msg={msg} />
      <button className="btn">{post ? 'Save' : 'Publish'}</button>
    </form>
  )
}
