import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Bars, Stat } from '../../components/ui.jsx'
import { useAdmin } from './AdminShell.jsx'

export default function Analytics() {
  const { schoolId } = useAdmin()
  const [d, setD] = useState(null)
  const [err, setErr] = useState(null)
  useEffect(() => {
    setD(null)
    supabase.rpc('school_analytics', { p_school: schoolId }).then(({ data, error }) => { setD(data); setErr(error?.message) })
  }, [schoolId])
  if (err) return <p className="error">{err}</p>
  if (!d) return <p className="muted">Loading…</p>
  return (
    <div>
      <div className="stats">
        <Stat n={d.total} label="Approved alumni" />
        <Stat n={d.with_login} label="Have logged in" />
        <Stat n={d.pending} label="Waiting for approval" />
        <Stat n={d.studying} label="Studying" />
        <Stat n={d.working} label="Working" />
        <Stat n={d.founders} label="Founders / business owners" />
        <Stat n={d.abroad} label="Living abroad" />
        <Stat n={d.avg_completion != null ? `${d.avg_completion}%` : null} label="Average profile complete" />
      </div>
      <div className="two-col">
        <Bars label="Alumni by batch" data={(d.by_year || []).map((x) => ({ ...x, k: String(x.k) }))} />
        <Bars label="Top cities" data={d.by_city} />
        <Bars label="Top countries" data={d.by_country} />
        <Bars label="Top colleges" data={d.by_college} />
        <Bars label="Top courses" data={d.by_course} />
        <Bars label="Top companies" data={d.by_company} />
        <Bars label="Top industries" data={d.by_industry} />
        <Bars label="Top job functions" data={d.by_function} />
      </div>
    </div>
  )
}
