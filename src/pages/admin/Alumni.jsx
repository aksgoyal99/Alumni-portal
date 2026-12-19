import { Fragment, useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import SchoolBadge from '../../components/SchoolBadge.jsx'
import { detailRows } from '../../components/ProfileFields.jsx'
import { useAdmin } from './AdminShell.jsx'
import { downloadCsv, fmtDate, mailLink, waLink } from '../../lib/util'

const TABS = [
  { key: 'approved', label: 'Alumni' },
  { key: 'pending', label: 'On hold' },
  { key: 'rejected', label: 'Removed' },
]

export default function AdminAlumni() {
  const { isAdmin, isGroupAdmin } = useAuth()
  const { schoolId, schools, setSchoolId } = useAdmin()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('approved')
  const schoolFilter = schoolId || 'all'
  const [login, setLogin] = useState('')
  const [complete, setComplete] = useState('')
  const [notable, setNotable] = useState(false)
  const [year, setYear] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    // Row-level security returns only the schools this admin manages.
    const { data, error } = await supabase.from('alumni').select('*').order('created_at', { ascending: false })
    if (error) setError(error.message)
    setRows(data || [])
    setLoading(false)
  }, [])

  useEffect(() => { if (isAdmin) load() }, [isAdmin, load])

  const schoolById = Object.fromEntries(schools.map((s) => [s.id, s]))
  const scoped = rows.filter((r) => schoolFilter === 'all' || r.school_id === schoolFilter)
  const counts = { pending: 0, approved: 0, rejected: 0 }
  for (const r of scoped) counts[r.status]++
  const needle = q.trim().toLowerCase()
  const visible = scoped.filter((r) =>
    r.status === tab &&
    (!year || String(r.passing_year) === year) &&
    (!login || (login === 'yes') === !!r.user_id) &&
    (!complete || (complete === 'low' ? r.profile_completion < 50 : r.profile_completion >= 80)) &&
    (!notable || r.is_notable) &&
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
    const cols = ['full_name', 'email', 'phone', 'passing_year', 'last_class', 'stream', 'gender', 'date_of_birth', 'current_city', 'country', 'occupation',
      'ug_college', 'ug_course', 'ug_end_year', 'pg_college', 'pg_course', 'pg_end_year',
      'company', 'designation', 'industry', 'functional_area', 'skills', 'linkedin_url', 'instagram_url', 'twitter_url',
      'profile_completion', 'is_notable', 'source', 'status', 'invited_at', 'last_seen_at', 'created_at']
    const data = visible.map((r) => ({ ...r, school: schoolById[r.school_id]?.name, has_login: r.user_id ? 'yes' : 'no' }))
    downloadCsv(`alumni-${tab}-${new Date().toISOString().slice(0, 10)}.csv`, data, ['school', ...cols, 'has_login'])
  }

  async function toggleNotable(r) {
    const { data, error } = await supabase.from('alumni').update({ is_notable: !r.is_notable }).eq('id', r.id).select().single()
    if (error) { setError(error.message); return }
    setRows((prev) => prev.map((x) => (x.id === r.id ? data : x)))
  }

  async function invited(ids) {
    await supabase.rpc('mark_invited', { p_ids: ids })
    const now = new Date().toISOString()
    setRows((prev) => prev.map((x) => (ids.includes(x.id) ? { ...x, invited_at: now, invite_count: (x.invite_count || 0) + 1 } : x)))
  }

  return (
    <div>

      {isGroupAdmin && schoolFilter === 'all' && <SchoolSummary schools={schools} rows={rows} onPick={setSchoolId} />}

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
        <select value={login} onChange={(e) => setLogin(e.target.value)}>
          <option value="">Logged in or not</option>
          <option value="yes">Has logged in</option>
          <option value="no">Never logged in</option>
        </select>
        <select value={complete} onChange={(e) => setComplete(e.target.value)}>
          <option value="">Any profile</option>
          <option value="low">Profile under 50%</option>
          <option value="high">Profile 80% or more</option>
        </select>
        <label className="check inline"><input type="checkbox" checked={notable} onChange={(e) => setNotable(e.target.checked)} /> Notable only</label>
        <button className="btn ghost" onClick={exportCsv} disabled={!visible.length}>Download for Excel ({visible.length})</button>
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
                  {r.is_notable && <span className="tag ok">★ Notable</span>}
                </div>
                <span className="muted small when">{r.profile_completion ?? 0}%</span>
              </button>
              {open === r.id && (
                <div className="alumni-detail">
                  <dl className="details">
                    <dt>School</dt><dd>{schoolById[r.school_id]?.name}</dd>
                    <dt>Email</dt><dd>{r.email ? <a href={`mailto:${r.email}`}>{r.email}</a> : '—'}</dd>
                    {detailRows(r).filter(([, v]) => v).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}
                    <dt>LinkedIn</dt><dd>{r.linkedin_url ? <a href={r.linkedin_url} target="_blank" rel="noreferrer">Open</a> : '—'}</dd>
                    {r.instagram_url && <><dt>Instagram</dt><dd><a href={r.instagram_url} target="_blank" rel="noreferrer">Open</a></dd></>}
                    {matchesImported(r) && <><dt>Note</dt><dd>This person is also in the old alumni list under the same email. Join the two so they show as one record.</dd></>}
                    {r.review_note && <><dt>Note</dt><dd>{r.review_note}</dd></>}
                    <dt>Profile</dt><dd>{r.profile_completion ?? 0}% complete</dd>
                    <dt>Invited</dt><dd>{r.invited_at ? `${fmtDate(r.invited_at)} (${r.invite_count}×)` : 'Not yet'}</dd>
                    <dt>Last seen</dt><dd>{r.last_seen_at ? fmtDate(r.last_seen_at) : r.user_id ? '—' : 'Has not logged in'}</dd>
                  </dl>
                  <div className="actions">
                    {r.status !== 'approved' && <button className="btn" onClick={() => setStatus(r, 'approved')}>{r.status === 'rejected' ? 'Let back in' : 'Approve'}</button>}
                    {r.status === 'approved' && matchesImported(r) && <button className="btn" onClick={() => setStatus(r, 'approved')}>Join with old record</button>}
                    {r.status !== 'rejected' && <button className="btn danger" onClick={() => setStatus(r, 'rejected')}>{r.status === 'approved' ? 'Remove from network' : 'Reject'}</button>}
                    {r.status !== 'pending' && <button className="btn ghost" onClick={() => setStatus(r, 'pending')}>Put on hold</button>}
                    {r.status === 'approved' && <button className="btn ghost" onClick={() => toggleNotable(r)}>{r.is_notable ? 'Remove notable' : 'Mark notable'}</button>}
                  </div>
                  {r.status === 'approved' && !r.user_id && (
                    <Invite r={r} school={schoolById[r.school_id]} onSent={() => invited([r.id])} />
                  )}
                  <div>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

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
            <span className="nums"><b>{a}</b> alumni{p ? <> · <b className="warn">{p}</b> on hold</> : null}</span>
          </button>
        )
      })}
    </div>
  )
}

export function ManageAdmins({ schools }) {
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

// Invite a person from the old list to log in. Opens WhatsApp or the admin's own email app with a ready message;
// nothing is sent automatically.
function Invite({ r, school, onSent }) {
  const link = `${window.location.origin}/${school?.slug}/register`
  const text = `Hello ${r.full_name.split(' ')[0]}, ${school?.name} has started its own alumni network. Please join and update your details here: ${link}`
  return (
    <div className="invite">
      <span className="muted small">Invite to join:</span>
      {r.phone && <a className="btn small ghost" href={waLink(r.phone, text)} target="_blank" rel="noreferrer" onClick={onSent}>WhatsApp</a>}
      {r.email && <a className="btn small ghost" href={mailLink(r.email, `Join the ${school?.name} alumni network`, text)} onClick={onSent}>Email</a>}
      <button className="btn small ghost" onClick={() => { navigator.clipboard?.writeText(text); onSent() }}>Copy message</button>
    </div>
  )
}
