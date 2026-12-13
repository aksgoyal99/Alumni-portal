import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import MemberOnly from './components/MemberOnly.jsx'
import Home from './pages/Home.jsx'
import SchoolPage from './pages/SchoolPage.jsx'
import Register from './pages/Register.jsx'
import Login from './pages/Login.jsx'
import ResetPassword from './pages/ResetPassword.jsx'
import MyProfile from './pages/MyProfile.jsx'
import AdminSignup from './pages/AdminSignup.jsx'
import NotFound from './pages/NotFound.jsx'

const Feed = lazy(() => import('./pages/member/Feed.jsx'))
const Directory = lazy(() => import('./pages/member/Directory.jsx'))
const Events = lazy(() => import('./pages/member/Events.jsx'))
const EventDetail = lazy(() => import('./pages/member/Events.jsx').then((m) => ({ default: m.EventDetail })))
const News = lazy(() => import('./pages/member/News.jsx'))
const NewsDetail = lazy(() => import('./pages/member/News.jsx').then((m) => ({ default: m.NewsDetail })))
const Jobs = lazy(() => import('./pages/member/Jobs.jsx'))
const Messages = lazy(() => import('./pages/member/Messages.jsx'))
const Memories = lazy(() => import('./pages/member/Memories.jsx'))
const Album = lazy(() => import('./pages/member/Memories.jsx').then((m) => ({ default: m.Album })))
const Mentoring = lazy(() => import('./pages/member/Mentoring.jsx'))
const Businesses = lazy(() => import('./pages/member/Businesses.jsx'))
const Refer = lazy(() => import('./pages/member/Refer.jsx'))
const Help = lazy(() => import('./pages/member/Help.jsx'))
const AdminShell = lazy(() => import('./pages/admin/AdminShell.jsx'))
const AdminAlumni = lazy(() => import('./pages/admin/Alumni.jsx'))
const Analytics = lazy(() => import('./pages/admin/Analytics.jsx'))
const AdminEvents = lazy(() => import('./pages/admin/AdminEvents.jsx'))
const AdminNews = lazy(() => import('./pages/admin/AdminNews.jsx'))
const Broadcasts = lazy(() => import('./pages/admin/Broadcasts.jsx'))
const Approvals = lazy(() => import('./pages/admin/Approvals.jsx'))
const Inbox = lazy(() => import('./pages/admin/Inbox.jsx'))
const Requests = lazy(() => import('./pages/admin/Requests.jsx'))
const AdminMemories = lazy(() => import('./pages/admin/AdminMemories.jsx'))
const Birthdays = lazy(() => import('./pages/admin/Birthdays.jsx'))
const Settings = lazy(() => import('./pages/admin/Settings.jsx'))
const Embed = lazy(() => import('./pages/Embed.jsx'))

const m = (el) => <MemberOnly>{el}</MemberOnly>

export default function App() {
  return (
    <Suspense fallback={<p className="muted" style={{ padding: '2rem' }}>Loading…</p>}>
      <Routes>
        <Route path="embed/:slug" element={<Embed />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="login" element={<Login />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="me" element={<MyProfile />} />
          <Route path="home" element={m(<Feed />)} />
          <Route path="directory" element={m(<Directory />)} />
          <Route path="events" element={m(<Events />)} />
          <Route path="events/:id" element={<EventDetail />} />
          <Route path="news" element={<News />} />
          <Route path="news/:id" element={<NewsDetail />} />
          <Route path="jobs" element={m(<Jobs />)} />
          <Route path="messages" element={m(<Messages />)} />
          <Route path="memories" element={m(<Memories />)} />
          <Route path="memories/:id" element={m(<Album />)} />
          <Route path="mentoring" element={m(<Mentoring />)} />
          <Route path="businesses" element={m(<Businesses />)} />
          <Route path="refer" element={m(<Refer />)} />
          <Route path="help" element={m(<Help />)} />
          <Route path="admin/create-account" element={<AdminSignup />} />
          <Route path="admin" element={<AdminShell />}>
            <Route index element={<AdminAlumni />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="events" element={<AdminEvents />} />
            <Route path="news" element={<AdminNews />} />
            <Route path="broadcasts" element={<Broadcasts />} />
            <Route path="approvals" element={<Approvals />} />
            <Route path="inbox" element={<Inbox />} />
            <Route path="requests" element={<Requests />} />
            <Route path="memories" element={<AdminMemories />} />
            <Route path="birthdays" element={<Birthdays />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path=":slug" element={<SchoolPage />} />
          <Route path=":slug/register" element={<Register />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
