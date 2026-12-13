import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { fmtDate, mailLink, waLink } from '../../lib/util'
import { Empty } from '../../components/ui.jsx'
import { useAdmin } from './AdminShell.jsx'

export default function Birthdays() {
  const { schoolId, schools } = useAdmin()
  const [rows, setRows] = useState(null)
  const [days, setDays] = useState(30)
  useEffect(() => {
    supabase.rpc('upcoming_birthdays', { p_school: schoolId, p_days: days }).then(({ data }) => setRows(data || []))
  }, [schoolId, days])
  const today = new Date().toISOString().slice(0, 10)
  return (
    <div>
      <div className="filters">
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Next 7 days</option><option value={30}>Next 30 days</option><option value={90}>Next 3 months</option>
        </select>
      </div>
      <p className="muted small">Only alumni who added their birthday to their profile appear here. Greetings open in WhatsApp or your email; nothing is sent automatically.</p>
      {!rows ? <p className="muted">Loading…</p> : rows.length === 0 ? <Empty>No birthdays coming up.</Empty> : (
        <ul className="simple-list">
          {rows.map((r) => {
            const school = schools.find((s) => s.id === r.school_id)
            const wish = `Happy birthday, ${r.full_name.split(' ')[0]}! Warm wishes from all of us at ${school?.name}.`
            return (
              <li key={r.id}>
                <b>{r.full_name}</b> {r.passing_year ? `(${r.passing_year})` : ''} {r.next_birthday === today && <span className="tag ok">Today</span>}
                <div className="muted small">{fmtDate(r.next_birthday, { day: 'numeric', month: 'long' })}{!schoolId && school ? ` · ${school.name}` : ''}</div>
                <div className="actions">
                  {r.phone && <a className="btn small ghost" href={waLink(r.phone, wish)} target="_blank" rel="noreferrer">WhatsApp wish</a>}
                  {r.email && <a className="btn small ghost" href={mailLink(r.email, 'Happy birthday!', wish)}>Email wish</a>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
