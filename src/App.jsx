import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import SchoolPage from './pages/SchoolPage.jsx'
import Register from './pages/Register.jsx'
import Login from './pages/Login.jsx'
import ResetPassword from './pages/ResetPassword.jsx'
import MyProfile from './pages/MyProfile.jsx'
import Admin from './pages/Admin.jsx'
import AdminSignup from './pages/AdminSignup.jsx'
import NotFound from './pages/NotFound.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="me" element={<MyProfile />} />
        <Route path="admin" element={<Admin />} />
        <Route path="admin/create-account" element={<AdminSignup />} />
        <Route path=":slug" element={<SchoolPage />} />
        <Route path=":slug/register" element={<Register />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
