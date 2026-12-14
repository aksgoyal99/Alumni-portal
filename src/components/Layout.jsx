import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'

export default function Layout() {
  const { user, isAdmin, isMember, signOut } = useAuth()
  const navigate = useNavigate()
  return (
    <div className="shell">
      <header className="topbar">
        <Link to={isMember ? '/home' : '/'} className="brand">
          <span className="brand-mark">A</span>
          <span>Alumni Network</span>
        </Link>
        <nav className="topnav">
          {user ? (
            <>
              {isAdmin && <NavLink to="/admin">Admin</NavLink>}
              <NavLink to="/me">My profile</NavLink>
              <button className="linkish" onClick={async () => { await signOut(); navigate('/') }}>Sign out</button>
            </>
          ) : (
            <NavLink to="/login">Sign in</NavLink>
          )}
        </nav>
      </header>
      {isMember && (
        <nav className="subnav">
          <NavLink to="/home">Home</NavLink>
          <NavLink to="/directory">Directory</NavLink>
          <NavLink to="/events">Events</NavLink>
          <NavLink to="/jobs">Jobs</NavLink>
          <NavLink to="/messages">Messages</NavLink>
          <NavLink to="/news">News</NavLink>
          <NavLink to="/memories">Memories</NavLink>
          <NavLink to="/mentoring">Mentoring</NavLink>
          <NavLink to="/businesses">Businesses</NavLink>
          <NavLink to="/refer">Admission query</NavLink>
          <NavLink to="/help">Help</NavLink>
        </nav>
      )}
      <main className="content">
        <Outlet />
      </main>
      <footer className="footer">
        Riverdale World School, Mahasamund · Riverdale World School, Gondia · Delhi Public School, Sambalpur · Delhi Public School, Chhindwara
      </footer>
    </div>
  )
}
