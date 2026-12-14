import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { fmtDate } from '../../lib/util'
import { Field, Msg } from '../../components/ui.jsx'

// Admission query form for signed-in members (/refer).
export function ReferralForm({ schoolId, userId, title = 'Student details', onDone }) {
  const blank = { student_name: '', parent_name: '', phone: '', email: '', class_applying: '', notes: '' }
  const [f, setF] = useState(blank)
  const [msg, setMsg] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    const row = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v === '' ? null : v]))
    const { error } = await supabase.from('referrals').insert({ ...row, school_id: schoolId, referred_by: userId ?? null, intake_year: new Date().getFullYear() })
    if (error) return setMsg({ type: 'error', text: error.message })
    setF(blank); setMsg({ type: 'success', text: 'Thank you. The school office will get in touch.' }); onDone?.()
  }
  return (
    <form className="form panel" onSubmit={submit}>
      <h3>{title}</h3>
      <Field label="Student's name *"><input required minLength={2} value={f.student_name} onChange={set('student_name')} /></Field>
      <Field label="Parent's name"><input value={f.parent_name} onChange={set('parent_name')} /></Field>
      <div className="row">
        <Field label="Phone *"><input required type="tel" minLength={6} maxLength={20} value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Email"><input type="email" value={f.email} onChange={set('email')} /></Field>
      </div>
      <Field label="Class applying for"><input placeholder="e.g. Class 6" value={f.class_applying} onChange={set('class_applying')} /></Field>
      <Field label="Anything else"><textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
      <Msg msg={msg} />
      <button className="btn">Send</button>
    </form>
  )
}

export default function Refer() {
  const { user, mySchoolId } = useAuth()
  const [mine, setMine] = useState([])
  const load = () => supabase.from('referrals').select('*').eq('referred_by', user.id).order('created_at', { ascending: false }).then(({ data }) => setMine(data || []))
  useEffect(() => { load() }, [])
  return (
    <div className="two-col">
      <div>
        <h1>School admission query</h1>
        <p className="muted">Looking for admission for your own child, or know a family that is? Send the details and the school's admissions team will get in touch.</p>
        <ReferralForm schoolId={mySchoolId} userId={user.id} onDone={load} />
      </div>
      <div>
        <h2>Your queries</h2>
        {mine.length === 0 ? <p className="muted">None yet.</p> : (
          <ul className="simple-list">
            {mine.map((r) => <li key={r.id}><b>{r.student_name}</b> <span className="muted small">{fmtDate(r.created_at)}</span> <span className="tag">{r.status}</span></li>)}
          </ul>
        )}
      </div>
    </div>
  )
}
