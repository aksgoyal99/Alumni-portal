import { Link, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'

export default function Layout() {
  const { user, isAdmin, signOut } = useAuth()
  const navigate = useNavigate()
  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark">A</span>
          <span>Alumni Network</span>
        </Link>
        <nav className="topnav">
          {user ? (
            <>
              {isAdmin && <Link to="/admin">Admin</Link>}
              <Link to="/me">My profile</Link>
              <button className="linkish" onClick={async () => { await signOut(); navigate('/') }}>Sign out</button>
            </>
          ) : (
            <Link to="/login">Sign in</Link>
          )}
        </nav>
      </header>
      <main className="content">
        <Outlet />
      </main>
      <footer className="footer">
        Riverdale Mahasamund · Riverdale Gondia · DPS Sambalpur · DPS Chandwada
      </footer>
    </div>
  )
}
