import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSchools } from '../lib/useSchools'
import { styleFor } from '../lib/schools'
import SchoolBadge from '../components/SchoolBadge.jsx'
import ProfileFields, { EMPTY_PROFILE } from '../components/ProfileFields.jsx'
import NotFound from './NotFound.jsx'

export default function Register() {
  const { slug } = useParams()
  const { schools, loading } = useSchools()
  const navigate = useNavigate()
  const school = schools.find((s) => s.slug === slug)
  const [profile, setProfile] = useState(EMPTY_PROFILE)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [checkEmail, setCheckEmail] = useState(false)
  const [resent, setResent] = useState(null)

  if (loading) return <p className="muted">Loading…</p>
  if (!school) return <NotFound />

  async function submit(e) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/me`,
        data: { ...profile, school_slug: slug },
      },
    })
    setBusy(false)
    if (error) { setError(friendly(error.message)); return }
    if (data.session) { navigate('/home'); return }
    // With email confirmation on, an email that already has an account comes back with no identities
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setError(ALREADY)
      return
    }
    setCheckEmail(true)
  }

  async function resend() {
    setResent('Sending…')
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/me` },
    })
    setResent(error ? friendly(error.message) : 'Sent again. Please check your inbox.')
  }

  if (checkEmail) {
    return (
      <div className="panel narrow">
        <h1>Almost done</h1>
        <p>We have sent a confirmation link to <b>{email}</b>. Open that email and tap the link to finish your registration.</p>
        <p>After that you are part of the {school.name} alumni network.</p>
        <p className="small">No email after a few minutes? Look in your Spam or Promotions folder, or{' '}
          <button type="button" className="linkish" onClick={resend}>send the link again</button>.
        </p>
        {resent && <p className="small">{resent}</p>}
        <p className="small">Already confirmed? <Link to={`/login?school=${slug}`}>Sign in</Link></p>
      </div>
    )
  }

  return (
    <div className="panel narrow" style={{ '--accent': styleFor(slug).accent }}>
      <div className="form-head">
        <SchoolBadge slug={slug} size={44} />
        <div>
          <p className="eyebrow">Alumni registration</p>
          <h1>{school.name}</h1>
        </div>
      </div>
      <form onSubmit={submit} className="form">
        <ProfileFields values={profile} onChange={setProfile} />
        <h3>Your login</h3>
        <label>Email *
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label>Create a password *
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          <span className="hint">At least 8 characters</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
          I am a former student of {school.name} and agree that the school may contact me using these details.
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Registering…' : 'Register'}</button>
        <p className="small">Already registered? <Link to={`/login?school=${slug}`}>Sign in</Link></p>
      </form>
    </div>
  )
}

const ALREADY = 'This email is already registered. Please sign in, or tap "Forgot password?" on the sign-in page to set a new password.'

function friendly(msg) {
  if (/already (been )?registered/i.test(msg)) return ALREADY
  if (/security purposes|only request this after/i.test(msg)) return 'Please wait a minute before asking for another email.'
  if (/rate limit/i.test(msg)) return 'Too many attempts right now. Please try again in a little while.'
  return msg
}
