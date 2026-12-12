import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth.jsx'
import { useSchools } from '../lib/useSchools'
import SchoolBadge from '../components/SchoolBadge.jsx'
import { detailRows } from '../components/ProfileFields.jsx'

const TABS = [
  { key: 'pending', label: 'Waiting for approval' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
]

export default function Admin() {
  const { user, ready, isAdmin, isGroupAdmin, adminSchoolIds } = useAuth()
  const { schools } = useSchools()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('pending')
  const [schoolFilter, setSchoolFilter] = useState('all')
  const [year, setYear] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const [error, setError] = useState(null)

  const mySchools = useMemo(
    () => (isGroupAdmin ? schools : schools.filter((s) => adminSchoolIds.includes(s.id))),
    [isGroupAdmin, schools, adminSchoolIds],
  )

  const load = useCallback(async () => {
    setLoading(true)
    // Row-level security returns only the schools this admin manages.
    const { data, error } = await supabase.from('alumni').select('*').order('created_at', { ascending: false })
    if (error) setError(error.message)
    setRows(data || [])
    setLoading(false)
  }, [])

  useEffect(() => { if (isAdmin) load() }, [isAdmin, load])

  if (!ready) return <p className="muted">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) {
    return (
      <div className="panel narrow">
        <h1>Admin</h1>
        <p>Your account ({user.email}) does not have admin access yet. Ask the group admin to add this email for your school.</p>
        <p className="small">Need a staff account? <Link to="/admin/create-account">Create one here</Link>.</p>
      </div>
    )
  }

  const schoolById = Object.fromEntries(schools.map((s) => [s.id, s]))
  const scoped = rows.filter((r) => schoolFilter === 'all' || r.school_id === schoolFilter)
  const counts = { pending: 0, approved: 0, rejected: 0 }
  for (const r of scoped) counts[r.status]++
  const needle = q.trim().toLowerCase()
  const visible = scoped.filter((r) =>
    r.status === tab &&
    (!year || String(r.passing_year) === year) &&
    (!needle || [r.full_name, r.email, r.phone, r.current_city, r.organisation].some((v) => v && v.toLowerCase().includes(needle))),
  )
  const years = [...new Set(scoped.map((r) => r.passing_year))].sort((a, b) => b - a)

  // Sign-ups whose email matches someone already on an imported list (not yet linked to a login)
  const importedByEmail = new Map()
  for (const r of rows) if (!r.user_id && r.email) {
    const k = `${r.school_id}|${r.email.toLowerCase()}`
    importedByEmail.set(k, (importedByEmail.get(k) || 0) + 1)
  }
  const matchesImported = (r) => r.user_id && r.email && importedByEmail.get(`${r.school_id}|${r.email.toLowerCase()}`) === 1

  async function setStatus(r, status) {
    if (status === 'approved') {
      const { error } = await supabase.rpc('approve_registration', { p_id: r.id })
      if (error) { setError(error.message); return }
      setOpen(null)
      load()
      return
    }
    let note = null
    if (status === 'rejected') {
      note = window.prompt('Reason (optional, the alumnus will see this):') ?? null
    }
    const { data, error } = await supabase.from('alumni').update({ status, review_note: note }).eq('id', r.id).select().single()
    if (error) { setError(error.message); return }
    setRows((prev) => prev.map((x) => (x.id === r.id ? data : x)))
  }

  function exportCsv() {
    const cols = ['full_name', 'email', 'phone', 'passing_year', 'last_class', 'stream', 'current_city', 'country', 'occupation',
      'ug_college', 'ug_course', 'ug_end_year', 'pg_college', 'pg_course', 'pg_end_year',
      'company', 'designation', 'industry', 'functional_area', 'skills', 'linkedin_url', 'instagram_url', 'twitter_url', 'source', 'status', 'created_at']
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = [['school', ...cols].join(',')]
    for (const r of visible) lines.push([esc(schoolById[r.school_id]?.name), ...cols.map((c) => esc(r[c]))].join(','))
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `alumni-${tab}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
  }

  return (
    <div className="admin">
      <div className="admin-head">
        <div>
          <p className="eyebrow">{isGroupAdmin ? 'Group admin · all schools' : 'School admin'}</p>
          <h1>Alumni registrations</h1>
        </div>
        {mySchools.length > 1 && (
          <select value={schoolFilter} onChange={(e) => setSchoolFilter(e.target.value)}>
            <option value="all">All schools</option>
            {mySchools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      {isGroupAdmin && schoolFilter === 'all' && <SchoolSummary schools={schools} rows={rows} onPick={setSchoolFilter} />}

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.key} className={tab === t.key ? 'tab active' : 'tab'} onClick={() => setTab(t.key)}>
            {t.label} <span className="count">{counts[t.key]}</span>
          </button>
        ))}
      </div>

      <div className="filters">
        <input placeholder="Search name, email, phone, city…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={year} onChange={(e) => setYear(e.target.value)}>
          <option value="">All batches</option>
          {years.map((y) => <option key={y} value={y}>Batch {y}</option>)}
        </select>
        <button className="btn ghost" onClick={exportCsv} disabled={!visible.length}>Download list</button>
      </div>

      {error && <p className="error">{error}</p>}
      {loading ? <p className="muted">Loading…</p> : visible.length === 0 ? (
        <p className="muted empty">Nothing here.</p>
      ) : (
        <ul className="alumni-list">
          {visible.map((r) => (
            <li key={r.id} className="alumni-item">
              <button className="alumni-summary" onClick={() => setOpen(open === r.id ? null : r.id)}>
                <SchoolBadge slug={schoolById[r.school_id]?.slug} size={34} />
                <div className="who">
                  <b>{r.full_name}</b>
                  <span className="muted small">{r.passing_year ? `Batch ${r.passing_year}` : 'Batch not given'}{r.stream ? ` · ${r.stream}` : ''}{r.current_city ? ` · ${r.current_city}` : ''}</span>
                  {matchesImported(r) && <span className="tag">Already in old alumni list</span>}
                  {r.source === 'import' && <span className="tag muted-tag">From old list{r.user_id ? ' · has logged in' : ''}</span>}
                </div>
                <span className="muted small when">{new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
              </button>
              {open === r.id && (
                <div className="alumni-detail">
                  <dl className="details">
                    <dt>School</dt><dd>{schoolById[r.school_id]?.name}</dd>
                    <dt>Email</dt><dd>{r.email ? <a href={`mailto:${r.email}`}>{r.email}</a> : '—'}</dd>
                    {detailRows(r).filter(([, v]) => v).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}
                    <dt>LinkedIn</dt><dd>{r.linkedin_url ? <a href={r.linkedin_url} target="_blank" rel="noreferrer">Open</a> : '—'}</dd>
                    {r.instagram_url && <><dt>Instagram</dt><dd><a href={r.instagram_url} target="_blank" rel="noreferrer">Open</a></dd></>}
                    {matchesImported(r) && <><dt>Note</dt><dd>This email is already in the old alumni list. Approving will join the two into one record.</dd></>}
                    {r.review_note && <><dt>Note</dt><dd>{r.review_note}</dd></>}
                  </dl>
                  <div className="actions">
                    {r.status !== 'approved' && <button className="btn" onClick={() => setStatus(r, 'approved')}>Approve</button>}
                    {r.status !== 'rejected' && <button className="btn danger" onClick={() => setStatus(r, 'rejected')}>Reject</button>}
                    {r.status !== 'pending' && <button className="btn ghost" onClick={() => setStatus(r, 'pending')}>Move back to waiting</button>}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {isGroupAdmin && <ManageAdmins schools={schools} />}
    </div>
  )
}

function SchoolSummary({ schools, rows, onPick }) {
  return (
    <div className="summary-grid">
      {schools.map((s) => {
        const mine = rows.filter((r) => r.school_id === s.id)
        const p = mine.filter((r) => r.status === 'pending').length
        const a = mine.filter((r) => r.status === 'approved').length
        return (
          <button key={s.id} className="summary-card" onClick={() => onPick(s.id)}>
            <SchoolBadge slug={s.slug} size={30} />
            <span className="name">{s.name}</span>
            <span className="nums"><b>{a}</b> approved · <b className={p ? 'warn' : ''}>{p}</b> waiting</span>
          </button>
        )
      })}
    </div>
  )
}

function ManageAdmins({ schools }) {
  const [admins, setAdmins] = useState([])
  const [email, setEmail] = useState('')
  const [school, setSchool] = useState('')
  const [msg, setMsg] = useState(null)

  const load = useCallback(() => supabase.rpc('list_admins').then(({ data }) => setAdmins(data || [])), [])
  useEffect(() => { load() }, [load])
  const nameOf = (id) => (id ? schools.find((s) => s.id === id)?.name : 'All schools (group admin)')

  async function add(e) {
    e.preventDefault()
    setMsg(null)
    const { error } = await supabase.rpc('grant_admin', { p_email: email, p_school_slug: school === '__all' ? null : school })
    if (error) setMsg({ type: 'error', text: error.message })
    else { setMsg({ type: 'ok', text: `${email} added.` }); setEmail(''); load() }
  }
  async function remove(id) {
    if (!window.confirm('Remove this admin?')) return
    const { error } = await supabase.rpc('revoke_admin', { p_admin_id: id })
    if (error) setMsg({ type: 'error', text: error.message }); else load()
  }

  return (
    <section className="panel admins">
      <h2>School admins</h2>
      <p className="muted small">
        Staff first create an account at <code>/admin/create-account</code>. Then add their email here and choose their school.
      </p>
      <ul className="admin-list">
        {admins.map((a) => (
          <li key={a.id}>
            <span>{a.email}</span>
            <span className="muted small">{nameOf(a.school_id)}</span>
            <button className="linkish" onClick={() => remove(a.id)}>Remove</button>
          </li>
        ))}
      </ul>
      <form className="filters" onSubmit={add}>
        <input type="email" required placeholder="Staff email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select required value={school} onChange={(e) => setSchool(e.target.value)}>
          <option value="">Choose school</option>
          {schools.map((s) => <option key={s.id} value={s.slug}>{s.name}</option>)}
          <option value="__all">All schools (group admin)</option>
        </select>
        <button className="btn">Add admin</button>
      </form>
      {msg && <p className={msg.type}>{msg.text}</p>}
    </section>
  )
}
