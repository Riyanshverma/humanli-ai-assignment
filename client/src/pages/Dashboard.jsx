import { ArrowUpRight, ChartBar, History, Plus, Ticket } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi, ticketApi } from '../api'
import { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { StatusBadge, PriorityBadge } from '../components/Badge'
import { PRIORITIES, label, timeAgo } from '../utils/format'

export default function Dashboard() {
  const { isAdmin } = useAuth()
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
    { label: 'Total tickets', value: stats.total, to: '/tickets' },
    { label: 'Open', value: stats.byStatus.open, to: '/tickets?status=open' },
    { label: 'In progress', value: stats.byStatus.in_progress, to: '/tickets?status=in_progress' },
    { label: 'Resolved', value: stats.byStatus.resolved, to: '/tickets?status=resolved' },
  ]

  const maxPriority = Math.max(1, ...Object.values(stats.byPriority))

  return (
    <div>
      <header className="page-header">
        <h1>Dashboard</h1>
        {!isAdmin && (
          <Link to="/tickets/new" className="btn btn-primary"><Plus aria-hidden="true" /> New ticket</Link>
        )}
      </header>

      <section className="stat-grid" aria-label="Ticket totals">
        {cards.map((card) => (
          <Link key={card.label} to={card.to} className="stat-card">
            <span>{card.label}</span>
            <strong>{card.value}</strong>
            <ArrowUpRight aria-hidden="true" />
          </Link>
        ))}
      </section>

      <div className={isAdmin ? 'dashboard-grid admin-dashboard' : 'dashboard-grid'}>
        <section className="card recent-panel">
          <div className="section-heading">
            <h2><Ticket aria-hidden="true" /> Recently updated</h2>
          </div>
          {recent.length === 0 ? (
            <p className="muted empty">
              No tickets yet. {!isAdmin && <Link to="/tickets/new">Raise your first one.</Link>}
            </p>
          ) : (
            <ul className="recent-list">
              {recent.map((t) => (
                <li key={t._id}>
                  <Link to={`/tickets/${t._id}`}>
                    <span className="recent-title">
                      <strong>{t.title}</strong>
                      <small className="muted">Updated {timeAgo(t.updatedAt)}</small>
                    </span>
                    <span className="list-meta">
                      <StatusBadge status={t.status} />
                      <PriorityBadge priority={t.priority} />
                    </span>
                    <ArrowUpRight className="recent-arrow" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="dashboard-side">
          <section className="card priority-panel">
            <div className="section-heading">
              <h2><ChartBar aria-hidden="true" /> By priority</h2>
            </div>
            <div className="bars">
              {PRIORITIES.map((p) => (
                <div key={p} className="bar-row">
                  <span>{label(p)}</span>
                  <div className="bar-track" aria-hidden="true">
                    <div className="bar-fill" style={{ width: `${(stats.byPriority[p] / maxPriority) * 100}%` }} />
                  </div>
                  <span className="bar-value">{stats.byPriority[p]}</span>
                </div>
              ))}
            </div>

            {isAdmin && (
              <dl className="mini-stats">
                <div>
                  <dt>Unassigned</dt>
                  <dd>{stats.unassigned}</dd>
                </div>
                <div>
                  <dt>Avg. resolution</dt>
                  <dd>{stats.avgResolutionHours === null ? '—' : `${stats.avgResolutionHours}h`}</dd>
                </div>
              </dl>
            )}
          </section>

          {isAdmin && (
            <section className="card activity-panel">
              <div className="section-heading">
                <h2><History aria-hidden="true" /> Latest activity</h2>
              </div>
              {activity.length === 0 ? (
                <p className="muted empty">No activity yet.</p>
              ) : (
                <ul className="activity-feed">
                  {activity.map((a) => (
                    <li key={a._id}>
                      <small className="muted">{timeAgo(a.createdAt)}</small>
                      <span>{a.message}</span>
                      {a.ticket ? (
                        <Link to={`/tickets/${a.ticket._id}`}>{a.ticket.title}</Link>
                      ) : (
                        <small className="muted">Ticket deleted</small>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
