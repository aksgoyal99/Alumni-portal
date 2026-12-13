import { useState } from 'react'
import { styleFor } from '../lib/schools'

export function Avatar({ name, url, size = 40, slug }) {
  const initials = (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  if (url) return <img className="avatar" src={url} alt="" style={{ width: size, height: size }} />
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: slug ? styleFor(slug).accent : '#64748b' }}>
      {initials}
    </span>
  )
}

export function Empty({ children }) {
  return <p className="muted empty">{children}</p>
}

export function Msg({ msg }) {
  if (!msg) return null
  return <p className={msg.type}>{msg.text}</p>
}

// Collapsible "add new" form wrapper
export function Toggle({ label, children, open: start = false }) {
  const [open, setOpen] = useState(start)
  return (
    <div className="toggle">
      {!open && <button className="btn" onClick={() => setOpen(true)}>{label}</button>}
      {open && (
        <div className="panel">
          <div className="toggle-head">
            <h3>{label}</h3>
            <button className="linkish" onClick={() => setOpen(false)}>Close</button>
          </div>
          {typeof children === 'function' ? children(() => setOpen(false)) : children}
        </div>
      )}
    </div>
  )
}

export function Field({ label, children, hint }) {
  return (
    <label>{label}
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}

export function Stat({ n, label }) {
  return (
    <div className="stat">
      <b>{n ?? '—'}</b>
      <span>{label}</span>
    </div>
  )
}

export function Bars({ data, label }) {
  if (!data?.length) return null
  const max = Math.max(...data.map((d) => d.n))
  return (
    <div className="bars">
      <h3>{label}</h3>
      {data.map((d) => (
        <div className="bar-row" key={d.k}>
          <span className="bar-label" title={d.k}>{d.k}</span>
          <span className="bar-track"><span className="bar-fill" style={{ width: `${(d.n / max) * 100}%` }} /></span>
          <span className="bar-n">{d.n}</span>
        </div>
      ))}
    </div>
  )
}

export function SchoolSelect({ schools, value, onChange, allLabel, required }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} required={required}>
      {allLabel !== undefined && <option value="">{allLabel}</option>}
      {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  )
}
