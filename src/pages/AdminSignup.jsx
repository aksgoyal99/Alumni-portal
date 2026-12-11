import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function AdminSignup() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(null)

  async function submit(e) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password,
      options: { emailRedirectTo: `${window.location.origin}/admin`, data: { account_type: 'staff' } },
    })
    setBusy(false)
    if (error) { setError(error.message); return }
    setDone(data.session ? 'created' : 'confirm')
  }

  if (done) {
    return (
      <div className="panel narrow">
        <h1>Staff account created</h1>
        {done === 'confirm' && <p>Please confirm your email using the link we sent to <b>{email}</b>.</p>}
        <p>Now ask the group admin to give this email access to your school. Once they do, the Admin page will open for you.</p>
        <Link className="btn" to="/admin">Go to Admin</Link>
      </div>
    )
  }

  return (
    <div className="panel narrow">
      <h1>Create a staff account</h1>
      <p className="muted">For school staff who will manage alumni. Alumni should register from their school's page instead.</p>
      <form onSubmit={submit} className="form">
        <label>Work email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label>Password
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      </form>
    </div>
  )
}
