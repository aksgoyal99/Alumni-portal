import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { styleFor } from '../lib/schools'
import { Avatar } from '../components/ui.jsx'

// Small public box schools can put on their own website. No contact details.
export default function Embed() {
  const { slug } = useParams()
  const [d, setD] = useState(null)
  useEffect(() => { supabase.rpc('public_school_summary', { p_slug: slug }).then(({ data }) => setD(data)) }, [slug])
  if (!d?.school) return null
  const url = `${window.location.origin}/${slug}`
  return (
    <div className="embed" style={{ '--accent': styleFor(slug).accent }}>
      <h2>{d.school.name} alumni</h2>
      <div className="stats">
        <div className="stat"><b>{d.total}</b><span>alumni</span></div>
        <div className="stat"><b>{d.cities}</b><span>cities</span></div>
        <div className="stat"><b>{d.countries}</b><span>countries</span></div>
      </div>
      {d.notable?.length > 0 && (
        <div className="notable-row">
          {d.notable.slice(0, 6).map((n, i) => (
            <div key={i} className="notable">
              <Avatar name={n.name} url={n.photo_url} size={48} slug={slug} />
              <b>{n.name}</b>
              <span className="muted small">{[n.designation, n.company || n.college].filter(Boolean).join(', ')}{n.passing_year ? ` · ${n.passing_year}` : ''}</span>
            </div>
          ))}
        </div>
      )}
      {d.top_colleges?.length > 0 && <p className="small"><b>Our alumni study at</b> {d.top_colleges.slice(0, 5).join(', ')}</p>}
      <a className="btn" href={url} target="_top">Join the alumni network</a>
    </div>
  )
}
