import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { useSchools } from '../../lib/useSchools'
import { Avatar, Empty, Stat } from '../../components/ui.jsx'

const WORK = ['Studying', 'Working', 'Own business', 'Preparing for exams']
const PAGE = 30

export default function Directory() {
  const { mySchoolId } = useAuth()
  const { schools } = useSchools()
  const [f, setF] = useState({ school: mySchoolId || '', q: '', year: '', city: '', country: '', college: '', company: '', work: '', notable: false, mentors: false })
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [facets, setFacets] = useState({})
  const [open, setOpen] = useState(null)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const slugOf = (id) => schools.find((s) => s.id === id)?.slug

  const search = useCallback(async (filters, pg) => {
    setLoading(true)
    const n = (v) => (v === '' || v === false ? null : v)
    const { data } = await supabase.rpc('directory_search', {
      p_school: n(filters.school), p_q: n(filters.q.trim()), p_year: filters.year ? Number(filters.year) : null,
      p_city: n(filters.city.trim()), p_country: n(filters.country), p_college: n(filters.college.trim()),
      p_company: n(filters.company.trim()), p_work: n(filters.work), p_notable: filters.notable || null,
      p_mentors: filters.mentors || null, p_limit: PAGE, p_offset: pg * PAGE,
    })
    setRows((prev) => (pg === 0 ? data || [] : [...prev, ...(data || [])]))
    setTotal(data?.[0]?.total ?? 0)
    setLoading(false)
  }, [])

  useEffect(() => {
    const t = setTimeout(() => { setPage(0); search(f, 0) }, 300)
    return () => clearTimeout(t)
  }, [f, search])

  useEffect(() => {
    supabase.rpc('directory_facets', { p_school: f.school || null }).then(({ data }) => setFacets(data || {}))
  }, [f.school])

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  return (
    <div>
      <h1>Alumni directory</h1>
      <div className="stats">
        <Stat n={facets.total} label="Alumni" />
        <Stat n={facets.studying} label="Studying" />
        <Stat n={facets.working} label="Working" />
        <Stat n={facets.abroad} label="Abroad" />
      </div>

      <div className="filters">
        <input placeholder="Search name, college, company, skill…" value={f.q} onChange={set('q')} />
        <select value={f.school} onChange={set('school')}>
          <option value="">All 4 schools</option>
          {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={f.year} onChange={set('year')}>
          <option value="">All batches</option>
          {(facets.years || []).map((y) => <option key={y} value={y}>Batch {y}</option>)}
        </select>
        <button className="btn ghost" onClick={() => setMore(!more)}>{more ? 'Fewer filters' : 'More filters'}</button>
      </div>
      {more && (
        <div className="filters">
          <input placeholder="City" value={f.city} onChange={set('city')} />
          <select value={f.country} onChange={set('country')}>
            <option value="">Any country</option>
            {(facets.countries || []).map((c) => <option key={c}>{c}</option>)}
          </select>
          <input placeholder="College" value={f.college} onChange={set('college')} />
          <input placeholder="Company" value={f.company} onChange={set('company')} />
          <select value={f.work} onChange={set('work')}>
            <option value="">Any status</option>
            {WORK.map((w) => <option key={w}>{w}</option>)}
          </select>
          <label className="check"><input type="checkbox" checked={f.notable} onChange={set('notable')} /> Notable alumni</label>
          <label className="check"><input type="checkbox" checked={f.mentors} onChange={set('mentors')} /> Open to mentoring</label>
        </div>
      )}

      <p className="muted small">{loading && page === 0 ? 'Searching…' : `${total} found`}</p>
      {!loading && rows.length === 0 && <Empty>No one matches these filters.</Empty>}
      <ul className="people">
        {rows.map((r) => (
          <li key={r.id} className={open === r.id ? 'person open' : 'person'}>
            <button className="person-head" onClick={() => setOpen(open === r.id ? null : r.id)}>
              <Avatar name={r.full_name} url={r.photo_url} slug={slugOf(r.school_id)} size={46} />
              <div className="who">
                <b>{r.full_name} {r.is_notable && <span className="tag">Notable</span>}</b>
                <span className="muted small">
                  {[r.passing_year && `Batch ${r.passing_year}`, r.designation && r.company ? `${r.designation}, ${r.company}` : r.company || r.ug_college, r.current_city].filter(Boolean).join(' · ')}
                </span>
              </div>
            </button>
            {open === r.id && (
              <div className="person-body">
                <dl className="details">
                  <dt>School</dt><dd>{schools.find((s) => s.id === r.school_id)?.name}</dd>
                  {r.ug_college && <><dt>College</dt><dd>{[r.ug_course, r.ug_college].filter(Boolean).join(', ')}</dd></>}
                  {r.pg_college && <><dt>Post-grad</dt><dd>{r.pg_college}</dd></>}
                  {r.company && <><dt>Work</dt><dd>{[r.designation, r.company].filter(Boolean).join(' at ')}</dd></>}
                  {r.industry && <><dt>Industry</dt><dd>{r.industry}</dd></>}
                  {(r.current_city || r.country) && <><dt>Lives in</dt><dd>{[r.current_city, r.country].filter(Boolean).join(', ')}</dd></>}
                  {r.skills && <><dt>Skills</dt><dd>{r.skills}</dd></>}
                  {r.bio && <><dt>About</dt><dd>{r.bio}</dd></>}
                  {r.email && <><dt>Email</dt><dd><a href={`mailto:${r.email}`}>{r.email}</a></dd></>}
                  {r.phone && <><dt>Mobile</dt><dd><a href={`tel:${r.phone}`}>{r.phone}</a></dd></>}
                </dl>
                <div className="actions">
                  {r.linkedin_url && <a className="btn ghost small" href={r.linkedin_url.startsWith('http') ? r.linkedin_url : `https://${r.linkedin_url}`} target="_blank" rel="noreferrer">LinkedIn</a>}
                  {r.has_login ? <Link className="btn small" to={`/messages?to=${r.id}`}>Message</Link> : <span className="muted small">Not on the portal yet</span>}
                  {r.open_to_mentor && <span className="tag">Open to mentoring</span>}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {rows.length < total && (
        <button className="btn ghost" onClick={() => { const p = page + 1; setPage(p); search(f, p) }}>Show more</button>
      )}
    </div>
  )
}
