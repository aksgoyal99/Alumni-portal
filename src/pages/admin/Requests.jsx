import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { downloadCsv, fmtDate, waLink } from '../../lib/util'
import { Empty } from '../../components/ui.jsx'
import { useAdmin } from './AdminShell.jsx'

export default function Requests() {
  const [tab, setTab] = useState('help')
  return (
    <div>
      <div className="tabs">
        <button className={tab === 'help' ? 'tab active' : 'tab'} onClick={() => setTab('help')}>Help requests</button>
        <button className={tab === 'ref' ? 'tab active' : 'tab'} onClick={() => setTab('ref')}>Admission referrals and enquiries</button>
      </div>
      {tab === 'help' ? <Grievances /> : <Referrals />}
    </div>
  )
}

function Grievances() {
  const { schoolId } = useAdmin()
  const [rows, setRows] = useState([])
  const [reply, setReply] = useState({})
  const [names, setNames] = useState({})
  const load = useCallback(async () => {
    let q = supabase.from('grievances').select('*')
    if (schoolId) q = q.eq('school_id', schoolId)
    const { data } = await q.order('created_at', { ascending: false })
    setRows(data || [])
    const ids = [...new Set((data || []).map((g) => g.user_id))]
    if (ids.length) {
      const { data: n } = await supabase.rpc('member_names', { p_ids: ids })
      setNames(Object.fromEntries((n || []).map((x) => [x.user_id, x.full_name])))
    }
  }, [schoolId])
  useEffect(() => { load() }, [load])
  async function update(g, patch) {
    await supabase.from('grievances').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', g.id)
    load()
  }
  if (!rows.length) return <Empty>No help requests.</Empty>
  return (
    <ul className="simple-list">
      {rows.map((g) => (
        <li key={g.id}>
          <b>{g.subject}</b> <span className={`tag ${g.status === 'Resolved' ? 'ok' : g.priority === 'High' ? '' : 'muted-tag'}`}>{g.status} · {g.priority}</span>
          <div className="muted small">{names[g.user_id] || 'Alumnus'} · {fmtDate(g.created_at)}</div>
          <div className="small prose">{g.body}</div>
          {g.resolution && <div className="small"><b>Reply:</b> {g.resolution}</div>}
          {g.status !== 'Resolved' && (
            <div className="inline-form">
              <textarea rows={2} placeholder="Reply / what was done" value={reply[g.id] || ''} onChange={(e) => setReply({ ...reply, [g.id]: e.target.value })} />
              <button className="btn small ghost" onClick={() => update(g, { status: 'In progress' })}>In progress</button>
              <button className="btn small" onClick={() => update(g, { status: 'Resolved', resolution: reply[g.id] || g.resolution })}>Resolve</button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function Referrals() {
  const { schoolId } = useAdmin()
  const [rows, setRows] = useState([])
  const load = useCallback(async () => {
    let q = supabase.from('referrals').select('*')
    if (schoolId) q = q.eq('school_id', schoolId)
    const { data } = await q.order('created_at', { ascending: false })
    setRows(data || [])
  }, [schoolId])
  useEffect(() => { load() }, [load])
  if (!rows.length) return <Empty>No referrals or enquiries yet.</Empty>
  return (
    <div>
      <button className="btn small ghost" onClick={() => downloadCsv('referrals.csv', rows, ['student_name', 'parent_name', 'phone', 'email', 'class_applying', 'referrer_name', 'status', 'notes', 'created_at'])}>Download for Excel</button>
      <ul className="simple-list">
        {rows.map((r) => (
          <li key={r.id}>
            <b>{r.student_name}</b>{r.class_applying ? ` · ${r.class_applying}` : ''}
            <div className="muted small">{fmtDate(r.created_at)} · {r.referrer_name ? `Referred by ${r.referrer_name}` : 'Enquiry from the school page'}</div>
            <div className="small">{r.parent_name ? `${r.parent_name} · ` : ''}<a href={`tel:${r.phone}`}>{r.phone}</a> · <a href={waLink(r.phone, '')} target="_blank" rel="noreferrer">WhatsApp</a>{r.email ? <> · <a href={`mailto:${r.email}`}>{r.email}</a></> : null}</div>
            {r.notes && <div className="small">{r.notes}</div>}
            <select className="inline-select" value={r.status} onChange={async (e) => { await supabase.from('referrals').update({ status: e.target.value }).eq('id', r.id); load() }}>
              {['New', 'Contacted', 'Admitted', 'Closed'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </div>
  )
}
