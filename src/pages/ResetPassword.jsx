import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth.jsx'

export default function ResetPassword() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)

  if (!ready) return <p className="muted">Loading…</p>
  if (!user) return <div className="panel narrow"><p>This reset link has expired. Please request a new one from the sign-in page.</p></div>

  async function submit(e) {
    e.preventDefault()
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    const { error } = await supabase.auth.updateUser({ password })
    if (error) setError(error.message)
    else navigate('/me')
  }

  return (
    <div className="panel narrow">
      <h1>Set a new password</h1>
      <form onSubmit={submit} className="form">
        <label>New password
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn">Save password</button>
      </form>
    </div>
  )
}
