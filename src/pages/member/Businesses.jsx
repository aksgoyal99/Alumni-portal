import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth.jsx'
import { mailLink, waLink } from '../../lib/util'
import { Empty, Field, Msg, Toggle } from '../../components/ui.jsx'

export const CATEGORIES = ['Education', 'Healthcare', 'IT and software', 'Manufacturing', 'Retail and trade', 'Food and hospitality', 'Finance and legal', 'Construction and real estate', 'Media and design', 'Agriculture', 'Services', 'Other']

export default function Businesses() {
  const { user } = useAuth()
  const [list, setList] = useState([])
  const [cat, setCat] = useState('')
  const [q, setQ] = useState('')
  async function load() {
    const { data } = await supabase.from('businesses').select('*').order('name')
    setList(data || [])
  }
  useEffect(() => { load() }, [])
  const needle = q.toLowerCase()
  const shown = list.filter((b) => (b.status === 'approved' || b.owner_id === user.id) && (!cat || b.category === cat)
    && (!needle || `${b.name} ${b.services} ${b.city} ${b.owner_name}`.toLowerCase().includes(needle)))
  return (
    <div>
      <div className="section-head">
        <h1>Alumni businesses</h1>
        <Toggle label="List my business">{(close) => <AddBusiness userId={user.id} onDone={() => { close(); load() }} />}</Toggle>
      </div>
      <p className="muted">Support businesses run by fellow alumni.</p>
      <div className="filters">
        <input className="search" placeholder="Search name, service or city" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      {shown.length === 0 ? <Empty>No businesses listed yet.</Empty> : (
        <div className="card-grid">
          {shown.map((b) => (
            <div key={b.id} className="post-card">
              <span className="tag muted-tag">{b.category}</span>
              <b>{b.name}</b>
              <span className="muted small">{b.owner_name}{b.city ? ` · ${b.city}` : ''}{b.status !== 'approved' ? ' · waiting for school check' : ''}</span>
              {b.description && <span className="small">{b.description}</span>}
              {b.services && <span className="small"><b>Offers:</b> {b.services}</span>}
              <div className="actions">
                {b.website && <a className="btn small ghost" href={b.website} target="_blank" rel="noreferrer">Website</a>}
                {b.phone && <a className="btn small ghost" href={waLink(b.phone, `Hi, I found ${b.name} on our school alumni portal.`)} target="_blank" rel="noreferrer">WhatsApp</a>}
                {b.email && <a className="btn small ghost" href={mailLink(b.email, b.name)}>Email</a>}
                {b.owner_id === user.id && <button className="linkish" onClick={async () => { await supabase.from('businesses').delete().eq('id', b.id); load() }}>Remove</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function AddBusiness({ userId, onDone }) {
  const [f, setF] = useState({ name: '', category: CATEGORIES[0], description: '', services: '', website: '', phone: '', email: '', city: '' })
  const [msg, setMsg] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault()
    const row = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v === '' ? null : v]))
    const { error } = await supabase.from('businesses').insert({ ...row, owner_id: userId, status: 'pending' })
    if (error) setMsg({ type: 'error', text: error.message }); else onDone()
  }
  return (
    <form className="form" onSubmit={submit}>
      <Field label="Business name *"><input required value={f.name} onChange={set('name')} /></Field>
      <Field label="Category"><select value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
      <Field label="What you do"><textarea rows={3} value={f.description} onChange={set('description')} /></Field>
      <Field label="Products or services"><input value={f.services} onChange={set('services')} /></Field>
      <div className="row">
        <Field label="City"><input value={f.city} onChange={set('city')} /></Field>
        <Field label="Phone / WhatsApp"><input value={f.phone} onChange={set('phone')} /></Field>
      </div>
      <div className="row">
        <Field label="Email"><input type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Website"><input type="url" placeholder="https://" value={f.website} onChange={set('website')} /></Field>
      </div>
      <Msg msg={msg} />
      <button className="btn">Send for school check</button>
    </form>
  )
}
