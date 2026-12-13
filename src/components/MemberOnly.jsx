import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'

// Wraps pages that only approved alumni and admins may use.
export default function MemberOnly({ children }) {
  const { ready, user, isMember, me } = useAuth()
  if (!ready) return <p className="muted">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (!isMember) {
    return (
      <div className="panel narrow">
        <h1>Almost there</h1>
        {me?.status === 'pending'
          ? <p>Your registration is waiting for your school's approval. Once approved, you can use the directory, events, jobs and more.</p>
          : <p>This part of the portal is for registered alumni.</p>}
        <Link className="btn" to="/me">Go to my profile</Link>
      </div>
    )
  }
  return children
}
