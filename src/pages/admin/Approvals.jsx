import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { ago } from '../../lib/util'
import { Empty } from '../../components/ui.jsx'
import { useAdmin } from './AdminShell.jsx'

export default function Approvals() {
  const { schoolId } = useAdmin()
  const [jobs, setJobs] = useState([])
  const [biz, setBiz] = useState([])
  const [tab, setTab] = useState('pending')
  const load = useCallback(async () => {
    const scope = (q) => (schoolId ? q.eq('school_id', schoolId) : q)
    const [{ data: j }, { data: b }] = await Promise.all([
      scope(supabase.from('jobs').select('*, job_interests(count)')).order('created_at', { ascending: false }),
      scope(supabase.from('businesses').select('*')).order('created_at', { ascending: false }),
    ])
    setJobs(j || []); setBiz(b || [])
  }, [schoolId])
  useEffect(() => { load() }, [load])
  const setJob = async (id, status) => { await supabase.from('jobs').update({ status }).eq('id', id); load() }
  const setBizStatus = async (id, status) => { await supabase.from('businesses').update({ status }).eq('id', id); load() }
  const pick = (rows) => rows.filter((r) => (tab === 'pending' ? r.status === 'pending' : r.status !== 'pending'))
  return (
    <div>
      <div className="tabs">
        <button className={tab === 'pending' ? 'tab active' : 'tab'} onClick={() => setTab('pending')}>To check <span className="count">{jobs.filter((x) => x.status === 'pending').length + biz.filter((x) => x.status === 'pending').length}</span></button>
        <button className={tab === 'done' ? 'tab active' : 'tab'} onClick={() => setTab('done')}>Checked</button>
      </div>
      <h2>Jobs</h2>
      {pick(jobs).length === 0 ? <Empty>Nothing here.</Empty> : (
        <ul className="simple-list">
          {pick(jobs).map((j) => (
            <li key={j.id}>
              <b>{j.title}</b> at {j.company} <span className="tag muted-tag">{j.status}</span>
              <div className="muted small">{[j.city, j.job_type, j.work_mode].filter(Boolean).join(' · ')} · posted {ago(j.created_at)} · {j.job_interests?.[0]?.count ?? 0} interested</div>
              {j.description && <div className="small">{j.description.slice(0, 300)}</div>}
              <div className="actions">
                {j.status !== 'approved' && <button className="btn small" onClick={() => setJob(j.id, 'approved')}>Approve</button>}
                {j.status !== 'rejected' && <button className="btn small ghost" onClick={() => setJob(j.id, 'rejected')}>Reject</button>}
                {j.status === 'approved' && <button className="btn small ghost" onClick={() => setJob(j.id, 'closed')}>Close</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <h2>Businesses</h2>
      {pick(biz).length === 0 ? <Empty>Nothing here.</Empty> : (
        <ul className="simple-list">
          {pick(biz).map((b) => (
            <li key={b.id}>
              <b>{b.name}</b> <span className="muted">by {b.owner_name}</span> <span className="tag muted-tag">{b.status}</span>
              <div className="muted small">{b.category}{b.city ? ` · ${b.city}` : ''}</div>
              {b.description && <div className="small">{b.description}</div>}
              <div className="actions">
                {b.status !== 'approved' && <button className="btn small" onClick={() => setBizStatus(b.id, 'approved')}>Approve</button>}
                {b.status !== 'rejected' && <button className="btn small ghost" onClick={() => setBizStatus(b.id, 'rejected')}>Reject</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
