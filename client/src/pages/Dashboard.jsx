import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi, ticketApi } from '../api'
import { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { StatusBadge, PriorityBadge } from '../components/Badge'
import { PRIORITIES, label, timeAgo } from '../utils/format'

export default function Dashboard() {
  const { user, isAdmin } = useAuth()
  const [stats, setStats] = useState(null)
  const [recent, setRecent] = useState([])
  const [activity, setActivity] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      ticketApi.stats(),
      ticketApi.list({ limit: 5, sort: '-updatedAt' }),
      isAdmin ? adminApi.activity(8) : Promise.resolve([]),
    ])
      .then(([statsData, ticketData, activityData]) => {
        setStats(statsData)
        setRecent(ticketData.data)
        setActivity(activityData)
      })
      .catch((err) => setError(errorMessage(err)))
  }, [isAdmin])

  if (error) return <div className="alert alert-error">{error}</div>
  if (!stats) return <p className="muted">Loading...</p>

  const cards = [
    { label: 'Total', value: stats.total, to: '/tickets' },
    { label: 'Open', value: stats.byStatus.open, to: '/tickets?status=open' },
    { label: 'In progress', value: stats.byStatus.in_progress, to: '/tickets?status=in_progress' },
    { label: 'Resolved', value: stats.byStatus.resolved, to: '/tickets?status=resolved' },
  ]

  const maxPriority = Math.max(1, ...Object.values(stats.byPriority))

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Hi, {user.name.split(' ')[0]}</h1>
          <p className="muted">
            {isAdmin ? 'Here is what is happening across the helpdesk.' : 'Here is an overview of your tickets.'}
          </p>
        </div>
        {!isAdmin && (
          <Link to="/tickets/new" className="btn btn-primary">
            New ticket
          </Link>
        )}
      </div>

      <div className="stat-grid">
        {cards.map((card) => (
          <Link key={card.label} to={card.to} className="stat-card">
            <span className="muted">{card.label}</span>
            <strong>{card.value}</strong>
          </Link>
        ))}
      </div>

      <div className="dashboard-grid">
        <section className="card">
          <h2>Recently updated</h2>
          {recent.length === 0 ? (
            <p className="muted">
              No tickets yet. {!isAdmin && <Link to="/tickets/new">Raise your first one.</Link>}
            </p>
          ) : (
            <ul className="simple-list">
              {recent.map((t) => (
                <li key={t._id}>
                  <Link to={`/tickets/${t._id}`}>{t.title}</Link>
                  <span className="list-meta">
                    <PriorityBadge priority={t.priority} />
                    <StatusBadge status={t.status} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2>By priority</h2>
          <div className="bars">
            {PRIORITIES.map((p) => (
              <div key={p} className="bar-row">
                <span>{label(p)}</span>
                <div className="bar-track">
                  <div
                    className={`bar-fill priority-${p}`}
                    style={{ width: `${(stats.byPriority[p] / maxPriority) * 100}%` }}
                  />
                </div>
                <span className="bar-value">{stats.byPriority[p]}</span>
              </div>
            ))}
          </div>

          {isAdmin && (
            <div className="mini-stats">
              <div>
                <span className="muted">Unassigned</span>
                <strong>{stats.unassigned}</strong>
              </div>
              <div>
                <span className="muted">Avg. resolution</span>
                <strong>{stats.avgResolutionHours === null ? '-' : `${stats.avgResolutionHours}h`}</strong>
              </div>
            </div>
          )}
        </section>

        {isAdmin && (
          <section className="card span-2">
            <h2>Latest activity</h2>
            {activity.length === 0 ? (
              <p className="muted">No activity yet.</p>
            ) : (
              <ul className="simple-list">
                {activity.map((a) => (
                  <li key={a._id}>
                    <span className="activity-item">
                      {a.message}
                      {a.ticket ? (
                        <Link to={`/tickets/${a.ticket._id}`}>{a.ticket.title}</Link>
                      ) : (
                        <small className="muted">ticket deleted</small>
                      )}
                    </span>
                    <small className="muted">{timeAgo(a.createdAt)}</small>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
