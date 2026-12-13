import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { useSchools } from '../../lib/useSchools'
import { fmtDate } from '../../lib/util'
import { Empty } from '../../components/ui.jsx'

const CAT = { news: 'News', announcement: 'Announcement', story: 'Success story' }

export default function News({ schoolId }) {
  const { mySchoolId } = useAuth()
  const [posts, setPosts] = useState([])
  const [cat, setCat] = useState('')
  const sid = schoolId ?? mySchoolId
  useEffect(() => {
    let q = supabase.from('posts').select('*').eq('published', true)
    if (sid) q = q.or(`school_id.is.null,school_id.eq.${sid}`)
    q.order('published_at', { ascending: false }).limit(60).then(({ data }) => setPosts(data || []))
  }, [sid])
  const list = cat ? posts.filter((p) => p.category === cat) : posts
  return (
    <div>
      {!schoolId && <h1>News and stories</h1>}
      <div className="tabs">
        {[['', 'All'], ['news', 'News'], ['announcement', 'Announcements'], ['story', 'Success stories']].map(([k, l]) => (
          <button key={k} className={cat === k ? 'tab active' : 'tab'} onClick={() => setCat(k)}>{l}</button>
        ))}
      </div>
      {list.length === 0 ? <Empty>Nothing posted yet.</Empty> : (
        <div className="card-grid">
          {list.map((p) => (
            <Link key={p.id} to={`/news/${p.id}`} className="post-card">
              {p.image_url && <img src={p.image_url} alt="" />}
              <span className="tag muted-tag">{CAT[p.category]}</span>
              <b>{p.title}</b>
              <span className="muted small">{fmtDate(p.published_at)}</span>
              <span className="small">{p.body.slice(0, 140)}{p.body.length > 140 ? '…' : ''}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export function NewsDetail() {
  const { id } = useParams()
  const { schools } = useSchools()
  const [p, setP] = useState(undefined)
  useEffect(() => { supabase.from('posts').select('*').eq('id', id).maybeSingle().then(({ data }) => setP(data)) }, [id])
  if (p === undefined) return <p className="muted">Loading…</p>
  if (!p) return <Empty>Not found.</Empty>
  const school = schools.find((s) => s.id === p.school_id)
  return (
    <article className="panel narrow">
      {p.image_url && <img className="cover" src={p.image_url} alt="" />}
      <span className="tag muted-tag">{CAT[p.category]}</span>
      <h1>{p.title}</h1>
      <p className="muted small">{fmtDate(p.published_at)} · {school ? school.name : 'All schools'}</p>
      <div className="prose">{p.body}</div>
      <p className="small"><Link to="/news">← All news</Link></p>
    </article>
  )
}
