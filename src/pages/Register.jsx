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
    if (data.session) navigate('/me')
    else setCheckEmail(true)
  }

  if (checkEmail) {
    return (
      <div className="panel narrow">
        <h1>Almost done</h1>
        <p>We have sent a confirmation link to <b>{email}</b>. Open it to confirm your email.</p>
        <p>After that, the {school.name} alumni team will review and approve your registration.</p>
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

function friendly(msg) {
  if (/already registered/i.test(msg)) return 'This email is already registered. Please sign in instead.'
  if (/rate limit/i.test(msg)) return 'Too many attempts right now. Please try again in a little while.'
  return msg
}
