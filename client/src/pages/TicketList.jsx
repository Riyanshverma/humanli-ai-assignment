import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom'
import { ticketApi } from '../api'
import { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { StatusBadge, PriorityBadge } from '../components/Badge'
import Pagination from '../components/Pagination'
import { CATEGORIES, PRIORITIES, STATUSES, label, timeAgo } from '../utils/format'

const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Newest first' },
  { value: 'createdAt', label: 'Oldest first' },
  { value: '-updatedAt', label: 'Recently updated' },
  { value: '-priority', label: 'Highest priority' },
  { value: 'priority', label: 'Lowest priority' },
]

const FILTER_KEYS = ['status', 'priority', 'category', 'assignedTo', 'search', 'sort', 'page']

export default function TicketList() {
  const { isAdmin } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [result, setResult] = useState({ data: [], pagination: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { key: locationKey } = useLocation()
  const navigationType = useNavigationType()
  const urlSearch = searchParams.get('search') || ''
  const [searchDraft, setSearchDraft] = useState({ locationKey, urlSearch, value: urlSearch })

  if (searchDraft.locationKey !== locationKey || searchDraft.urlSearch !== urlSearch) {
    const restoreSearch = navigationType === 'POP' || searchDraft.urlSearch !== urlSearch
    setSearchDraft({ locationKey, urlSearch, value: restoreSearch ? urlSearch : searchDraft.value })
  }

  const setSearchText = (value) => setSearchDraft({ locationKey, urlSearch, value })

  // the URL is the source of truth for filters, so they survive refresh and can be shared
  const params = Object.fromEntries(
    FILTER_KEYS.filter((k) => searchParams.get(k)).map((k) => [k, searchParams.get(k)]),
  )
  const paramsKey = searchParams.toString()

  useEffect(() => {
    setLoading(true)
    ticketApi
      .list({ limit: 10, ...Object.fromEntries(new URLSearchParams(paramsKey)) })
      .then((res) => {
        setResult(res)
        setError('')
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [paramsKey])

  const setFilter = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setSearchParams(next)
  }

  useEffect(() => {
    const query = searchDraft.value.trim()
    if (query === urlSearch) return
    const timer = setTimeout(() => {
      const next = new URLSearchParams(paramsKey)
      if (query) next.set('search', query)
      else next.delete('search')
      next.delete('page')
      setSearchParams(next)
    }, 400)
    return () => clearTimeout(timer)
  }, [searchDraft, urlSearch, paramsKey, setSearchParams])

  const hasFilters = ['status', 'priority', 'category', 'assignedTo', 'search'].some((k) => params[k])

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{isAdmin ? 'All tickets' : 'My tickets'}</h1>
          {result.pagination && (
            <p className="muted">
              {result.pagination.total} ticket{result.pagination.total === 1 ? '' : 's'}
            </p>
          )}
        </div>
        {!isAdmin && (
          <Link to="/tickets/new" className="btn btn-primary">
            New ticket
          </Link>
        )}
      </div>

      <div className="filters card">
        <input
          className="search"
          type="search"
          aria-label="Search tickets"
          placeholder="Search title or description"
          value={searchDraft.value}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <select aria-label="Status" value={params.status || ''} onChange={(e) => setFilter('status', e.target.value)}>
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
        <select aria-label="Priority" value={params.priority || ''} onChange={(e) => setFilter('priority', e.target.value)}>
          <option value="">Any priority</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {label(p)}
            </option>
          ))}
        </select>
        <select aria-label="Category" value={params.category || ''} onChange={(e) => setFilter('category', e.target.value)}>
          <option value="">Any category</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {label(c)}
            </option>
          ))}
        </select>
        {isAdmin && (
          <select aria-label="Assignee" value={params.assignedTo || ''} onChange={(e) => setFilter('assignedTo', e.target.value)}>
            <option value="">Anyone</option>
            <option value="me">Assigned to me</option>
            <option value="none">Unassigned</option>
          </select>
        )}
        <select aria-label="Sort tickets" value={params.sort || '-createdAt'} onChange={(e) => setFilter('sort', e.target.value)}>
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {hasFilters && (
          <button
            className="link-button"
            onClick={() => {
              setSearchText('')
              setSearchParams({})
            }}
          >
            Clear
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card table-card">
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              {isAdmin && <th>Raised by</th>}
              <th>Category</th>
              <th>Priority</th>
              <th>Status</th>
              {isAdmin && <th>Assignee</th>}
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {!loading && result.data.length === 0 && (
              <tr>
                <td colSpan={isAdmin ? 7 : 5} className="empty">
                  {hasFilters ? 'No tickets match these filters.' : 'No tickets yet.'}
                </td>
              </tr>
            )}
            {result.data.map((t) => (
              <tr key={t._id}>
                <td>
                  <Link to={`/tickets/${t._id}`} className="ticket-link">
                    {t.title}
                  </Link>
                  {t.commentCount > 0 && <span className="comment-count">{t.commentCount} comment{t.commentCount === 1 ? '' : 's'}</span>}
                </td>
                {isAdmin && <td>{t.createdBy?.name}</td>}
                <td>{label(t.category)}</td>
                <td>
                  <PriorityBadge priority={t.priority} />
                </td>
                <td>
                  <StatusBadge status={t.status} />
                </td>
                {isAdmin && <td>{t.assignedTo?.name || <span className="muted">-</span>}</td>}
                <td className="muted">{timeAgo(t.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && <p className="muted table-loading">Loading...</p>}
      </div>

      {result.pagination && (
        <Pagination
          page={result.pagination.page}
          totalPages={result.pagination.totalPages}
          onChange={(p) => setFilter('page', String(p))}
        />
      )}
    </div>
  )
}
