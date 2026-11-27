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
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/dashboard" className="brand">
            Helpdesk
          </NavLink>

          <nav className="nav">
            <NavLink to="/dashboard">Dashboard</NavLink>
            <NavLink to="/tickets" end>
              {isAdmin ? 'All tickets' : 'My tickets'}
            </NavLink>
            {!isAdmin && <NavLink to="/tickets/new">New ticket</NavLink>}
          </nav>

          <div className="topbar-right">
            <NotificationBell />
            <span className="user-chip" title={user.email}>
              {user.name}
              {isAdmin && <span className="role-tag">admin</span>}
            </span>
            <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        <Outlet />
      </main>
    </div>
  )
}
