import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [params] = useSearchParams()
  const school = params.get('school')
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [info, setInfo] = useState(null)
  const [unconfirmed, setUnconfirmed] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError(null); setInfo(null); setUnconfirmed(false); setBusy(true)
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) {
      setBusy(false)
      if (/not confirmed/i.test(error.message)) {
        setUnconfirmed(true)
        setError('Your email is not confirmed yet. Please open the email we sent you and tap the link.')
      } else {
        setError(error.message === 'Invalid login credentials' ? 'Email or password is wrong.' : error.message)
      }
      return
    }
    const { data: admin } = await supabase.from('admins').select('id').eq('user_id', data.user.id).limit(1)
    setBusy(false)
    navigate(admin?.length ? '/admin' : '/me')
  }

  async function resend() {
    setError(null); setInfo(null)
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/me` },
    })
    if (error) setError(/security purposes|only request this after/i.test(error.message)
      ? 'Please wait a minute before asking for another email.' : error.message)
    else { setUnconfirmed(false); setInfo('Confirmation email sent again. Please check your inbox and Spam folder.') }
  }

  async function forgot() {
    setError(null); setInfo(null)
    if (!email) { setError('Type your email above first, then tap "Forgot password".'); return }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) setError(error.message)
    else setInfo('If that email is registered, a password reset link is on its way.')
  }

  return (
    <div className="panel narrow">
      <h1>Sign in</h1>
      <p className="muted">For alumni and school admins.</p>
      <form onSubmit={submit} className="form">
        <label>Email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label>Password
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {error && <p className="error">{error}</p>}
        {unconfirmed && <button type="button" className="linkish" onClick={resend}>Send the confirmation email again</button>}
        {info && <p className="ok">{info}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <button type="button" className="linkish" onClick={forgot}>Forgot password?</button>
        <p className="small">
          New here? {school ? <Link to={`/${school}/register`}>Register as alumni</Link> : <Link to="/">Pick your school to register</Link>}
        </p>
      </form>
    </div>
  )
}
