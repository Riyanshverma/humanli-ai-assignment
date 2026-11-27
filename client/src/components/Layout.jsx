import { Headset, LayoutDashboard, LogOut, Plus, Ticket } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import NotificationBell from './NotificationBell'

export default function Layout() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <NavLink to="/dashboard" className="brand">
          <span className="brand-mark"><Headset aria-hidden="true" /></span>
          Helpdesk
        </NavLink>
        <nav className="nav" aria-label="Workspace">
          <NavLink to="/dashboard"><LayoutDashboard aria-hidden="true" /> Dashboard</NavLink>
          <NavLink to="/tickets" end>
            <Ticket aria-hidden="true" /> {isAdmin ? 'All tickets' : 'My tickets'}
          </NavLink>
          {!isAdmin && <NavLink to="/tickets/new"><Plus aria-hidden="true" /> New ticket</NavLink>}
        </nav>
      </aside>

      <header className="workspace-bar">
        <NotificationBell />
        <span className="user-chip" title={user.email}>
          <span className="user-name">{user.name}</span>
          {isAdmin && <span className="role-tag">Admin</span>}
        </span>
        <button className="btn btn-ghost btn-sm logout-button" aria-label="Log out" onClick={handleLogout}>
          <LogOut aria-hidden="true" /> <span>Log out</span>
        </button>
      </header>

      <main className="container">
        <Outlet />
      </main>
    </div>
  )
}
