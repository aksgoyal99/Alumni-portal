import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { clearSchoolsCache } from '../../lib/useSchools'
import { Field, Msg } from '../../components/ui.jsx'
import { ManageAdmins } from './Alumni.jsx'
import { useAdmin } from './AdminShell.jsx'

const FIELDS = [
  ['tagline', 'One-line tagline'], ['about', 'About the school (shown on its alumni page)'],
  ['website_url', 'School website'], ['logo_url', 'Logo picture link'], ['google_review_url', 'Google review link'],
  ['facebook_url', 'Facebook page'], ['instagram_url', 'Instagram page'], ['linkedin_url', 'LinkedIn page'],
]

export default function Settings() {
  const { school, isGroupAdmin, schools } = useAdmin()
  return (
    <div>
      {school ? <SchoolProfile key={school.id} school={school} /> : <p className="muted">Pick a school at the top to edit its page and get its website links.</p>}
      {school && <Widgets school={school} />}
      {isGroupAdmin && <ManageAdmins schools={schools} />}
    </div>
  )
}

function SchoolProfile({ school }) {
  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, school[k] || ''])))
  const [msg, setMsg] = useState(null)
  async function save(e) {
    e.preventDefault()
    const patch = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || null]))
    const { error } = await supabase.from('schools').update(patch).eq('id', school.id)
    if (error) setMsg({ type: 'error', text: error.message })
    else { clearSchoolsCache(); setMsg({ type: 'ok', text: 'Saved. Reload the page to see it everywhere.' }) }
  }
  return (
    <form className="panel form" onSubmit={save}>
      <h2>School page</h2>
      {FIELDS.map(([k, label]) => (
        <Field key={k} label={label} hint={k === 'google_review_url' ? 'Alumni see a "Review us on Google" button with this link.' : undefined}>
          {k === 'about' ? <textarea rows={4} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            : <input type={k === 'tagline' ? 'text' : 'url'} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}
        </Field>
      ))}
      <Msg msg={msg} />
      <button className="btn">Save</button>
    </form>
  )
}

function Widgets({ school }) {
  const origin = window.location.origin
  const page = `${origin}/${school.slug}`
  const embed = `<iframe src="${origin}/embed/${school.slug}" style="width:100%;max-width:720px;height:460px;border:0" title="${school.name} alumni" loading="lazy"></iframe>`
  const [copied, setCopied] = useState('')
  useEffect(() => { if (copied) { const t = setTimeout(() => setCopied(''), 2000); return () => clearTimeout(t) } }, [copied])
  const copy = (k, v) => { navigator.clipboard?.writeText(v); setCopied(k) }
  return (
    <section className="panel">
      <h2>Links for the school website</h2>
      <p className="muted small">Send these to whoever looks after the school website.</p>
      <Field label="Alumni page link (for a menu button)">
        <div className="copy-row"><input readOnly value={page} /><button className="btn small ghost" onClick={() => copy('page', page)}>{copied === 'page' ? 'Copied' : 'Copy'}</button></div>
      </Field>
      <Field label="Alumni box to paste into a web page (shows alumni count, top colleges, notable alumni)">
        <div className="copy-row"><textarea readOnly rows={3} value={embed} /><button className="btn small ghost" onClick={() => copy('embed', embed)}>{copied === 'embed' ? 'Copied' : 'Copy'}</button></div>
      </Field>
      <a className="small" href={`/embed/${school.slug}`} target="_blank" rel="noreferrer">Preview the alumni box</a>
    </section>
  )
}
