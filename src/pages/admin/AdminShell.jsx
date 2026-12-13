import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useOutletContext } from 'react-router-dom'
import { useAuth } from '../../lib/auth.jsx'
import { useSchools } from '../../lib/useSchools'

const SECTIONS = [
  ['', 'Alumni'], ['analytics', 'Analytics'], ['events', 'Events'], ['news', 'News'], ['broadcasts', 'Email broadcasts'],
  ['approvals', 'Jobs and businesses'], ['inbox', 'Inbox'], ['requests', 'Requests and referrals'],
  ['memories', 'Memories and videos'], ['birthdays', 'Birthdays'], ['settings', 'Settings'],
]

export const useAdmin = () => useOutletContext()

export default function AdminShell() {
  const { user, ready, isAdmin, isGroupAdmin, adminSchoolIds } = useAuth()
  const { schools } = useSchools()
  const mySchools = useMemo(() => (isGroupAdmin ? schools : schools.filter((s) => adminSchoolIds.includes(s.id))), [isGroupAdmin, schools, adminSchoolIds])
  const [schoolId, setSchoolId] = useState(() => localStorage.getItem('admin-school') || '')
  useEffect(() => {
    // School admins always work on one of their own schools
    if (!isGroupAdmin && mySchools.length && !mySchools.some((s) => s.id === schoolId)) setSchoolId(mySchools[0].id)
  }, [isGroupAdmin, mySchools, schoolId])
  useEffect(() => { localStorage.setItem('admin-school', schoolId) }, [schoolId])

  if (!ready) return <p className="muted">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) {
    return (
      <div className="panel narrow">
        <h1>Admin</h1>
        <p>Your account ({user.email}) does not have admin access yet. Ask the group admin to add this email for your school.</p>
        <p className="small">Need a staff account? <Link to="/admin/create-account">Create one here</Link>.</p>
      </div>
    )
  }
  const school = schools.find((s) => s.id === schoolId) || null
  return (
    <div className="admin">
      <div className="admin-head">
        <div>
          <p className="eyebrow">{isGroupAdmin ? 'Group admin' : 'School admin'}</p>
          <h1>{school ? school.name : 'All four schools'}</h1>
        </div>
        {(mySchools.length > 1 || isGroupAdmin) && (
          <select value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
            {isGroupAdmin && <option value="">All schools</option>}
            {mySchools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>
      <nav className="subnav admin-nav">
        {SECTIONS.map(([path, label]) => <NavLink key={path} end to={`/admin${path ? '/' + path : ''}`}>{label}</NavLink>)}
      </nav>
      <Outlet context={{ schoolId: schoolId || null, school, schools, mySchools, isGroupAdmin, setSchoolId }} />
    </div>
  )
}
