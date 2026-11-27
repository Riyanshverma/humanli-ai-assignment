import { MessageSquare, Plus, Search } from 'lucide-react'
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
            <Plus aria-hidden="true" /> New ticket
          </Link>
        )}
      </div>

      <section className="filters" aria-label="Ticket filters">
        <div className="filter-main">
          <div className="search-field">
            <Search aria-hidden="true" />
            <input
              type="search"
              aria-label="Search tickets"
              placeholder="Search tickets"
              value={searchDraft.value}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>
          <select aria-label="Sort tickets" value={params.sort || '-createdAt'} onChange={(e) => setFilter('sort', e.target.value)}>
            {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div className="filter-options">
          <label>
            Status
            <select aria-label="Status" value={params.status || ''} onChange={(e) => setFilter('status', e.target.value)}>
              <option value="">Any status</option>
              {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
          </label>
          <label>
            Priority
            <select aria-label="Priority" value={params.priority || ''} onChange={(e) => setFilter('priority', e.target.value)}>
              <option value="">Any priority</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}
            </select>
          </label>
          <label>
            Category
            <select aria-label="Category" value={params.category || ''} onChange={(e) => setFilter('category', e.target.value)}>
              <option value="">Any category</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{label(c)}</option>)}
            </select>
          </label>
          {isAdmin && (
            <label>
              Assignee
              <select aria-label="Assignee" value={params.assignedTo || ''} onChange={(e) => setFilter('assignedTo', e.target.value)}>
                <option value="">Anyone</option>
                <option value="me">Assigned to me</option>
                <option value="none">Unassigned</option>
              </select>
            </label>
          )}
          {hasFilters && (
            <button
              className="btn btn-ghost"
              onClick={() => {
                setSearchText('')
                setSearchParams({})
              }}
            >
              Clear
            </button>
          )}
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card table-card" role="region" aria-label="Ticket results" tabIndex={0}>
        <table className="table" role="table" aria-label={isAdmin ? 'All tickets' : 'My tickets'}>
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">Title</th>
              {isAdmin && <th scope="col" role="columnheader">Raised by</th>}
              <th scope="col" role="columnheader">Category</th>
              <th scope="col" role="columnheader">Priority</th>
              <th scope="col" role="columnheader">Status</th>
              {isAdmin && <th scope="col" role="columnheader">Assignee</th>}
              <th scope="col" role="columnheader">Updated</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {!loading && result.data.length === 0 && (
              <tr role="row">
                <td role="cell" colSpan={isAdmin ? 7 : 5} className="empty">
                  {hasFilters ? 'No tickets match these filters.' : 'No tickets yet.'}
                </td>
              </tr>
            )}
            {result.data.map((t) => (
              <tr role="row" key={t._id}>
                <td role="cell">
                  <Link to={`/tickets/${t._id}`} className="ticket-link">
                    {t.title}
                  </Link>
                  {t.commentCount > 0 && <span className="comment-count"><MessageSquare aria-hidden="true" /> {t.commentCount} comment{t.commentCount === 1 ? '' : 's'}</span>}
                </td>
                {isAdmin && <td role="cell" data-label="Raised by">{t.createdBy?.name}</td>}
                <td role="cell" data-label="Category">{label(t.category)}</td>
                <td role="cell" data-label="Priority">
                  <PriorityBadge priority={t.priority} />
                </td>
                <td role="cell" data-label="Status">
                  <StatusBadge status={t.status} />
                </td>
                {isAdmin && <td role="cell" data-label="Assignee">{t.assignedTo?.name || <span className="muted">-</span>}</td>}
                <td role="cell" className="muted" data-label="Updated">{timeAgo(t.updatedAt)}</td>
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
