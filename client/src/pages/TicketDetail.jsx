import { ArrowLeft, History, MessageSquare, Pencil, SlidersHorizontal, Ticket, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { adminApi, ticketApi } from '../api'
import { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { StatusBadge, PriorityBadge } from '../components/Badge'
import TicketForm from '../components/TicketForm'
import { PRIORITIES, STATUSES, formatDate, label, timeAgo } from '../utils/format'

export default function TicketDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, isAdmin } = useAuth()

  const [ticket, setTicket] = useState(null)
  const [comments, setComments] = useState([])
  const [activity, setActivity] = useState([])
  const [admins, setAdmins] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [posting, setPosting] = useState(false)

  const load = useCallback(async () => {
    try {
      const [t, c, a] = await Promise.all([
        ticketApi.get(id),
        ticketApi.comments(id),
        ticketApi.activity(id),
      ])
      setTicket(t)
      setComments(c)
      setActivity(a)
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (isAdmin) adminApi.users('admin').then(setAdmins).catch(() => {})
  }, [isAdmin])

  // events are handled in the background on the server, so give the
  // activity log a moment before refreshing it
  const refreshActivity = () => setTimeout(() => ticketApi.activity(id).then(setActivity).catch(() => {}), 300)

  if (error && !ticket) {
    return (
      <div className="narrow">
        <div className="alert alert-error">{error}</div>
        <Link to="/tickets">Back to tickets</Link>
      </div>
    )
  }
  if (!ticket) return <p className="muted">Loading...</p>

  const isOwner = ticket.createdBy?._id === user._id
  const canEdit = isOwner && ticket.status === 'open'
  const canDelete = isAdmin || (isOwner && ticket.status === 'open')
  const canComment = isAdmin || ticket.status !== 'closed'

  const flash = (message) => {
    setNotice(message)
    setTimeout(() => setNotice(''), 2500)
  }

  const handleEdit = async (data) => {
    try {
      setTicket(await ticketApi.update(id, data))
      setEditing(false)
      flash('Ticket updated')
      refreshActivity()
    } catch (err) {
      throw new Error(errorMessage(err))
    }
  }

  const handleManage = async (field, value) => {
    setError('')
    try {
      setTicket(await ticketApi.manage(id, { [field]: value }))
      flash(`${label(field === 'assignedTo' ? 'assignee' : field)} updated`)
      refreshActivity()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Delete this ticket? This cannot be undone.')) return
    try {
      await ticketApi.remove(id)
      navigate('/tickets')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const handleComment = async (e) => {
    e.preventDefault()
    if (!commentText.trim()) return
    setPosting(true)
    setError('')
    try {
      const comment = await ticketApi.addComment(id, commentText)
      setComments((prev) => [...prev, comment])
      setCommentText('')
      refreshActivity()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPosting(false)
    }
  }

  return (
    <div>
      <Link to="/tickets" className="back-link"><ArrowLeft aria-hidden="true" /> Back to tickets</Link>
      <header className="page-header ticket-header">
        <div>
          <h1>{ticket.title}</h1>
          <div className="ticket-badges">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <span className="badge">{label(ticket.category)}</span>
          </div>
        </div>
        {!editing && (canEdit || canDelete) && (
          <div className="ticket-actions">
            {canEdit && (
              <button className="btn btn-ghost" onClick={() => setEditing(true)}>
                <Pencil aria-hidden="true" /> Edit
              </button>
            )}
            {canDelete && (
              <button className="btn btn-danger" onClick={handleDelete}>
                <Trash2 aria-hidden="true" /> Delete
              </button>
            )}
          </div>
        )}
      </header>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <div className="section-heading">
              <h2><Ticket aria-hidden="true" /> {editing ? 'Edit ticket' : 'Description'}</h2>
            </div>
            <div className="panel-body">
              {editing ? (
                <TicketForm
                  initial={ticket}
                  submitLabel="Save changes"
                  onSubmit={handleEdit}
                  onCancel={() => setEditing(false)}
                />
              ) : (
                <>
                  <p className="description">{ticket.description}</p>
                  {isOwner && ticket.status !== 'open' && (
                    <p className="muted small ticket-hint">
                      Support has started on this ticket, so it can no longer be edited. Add a comment instead.
                    </p>
                  )}
                </>
              )}
            </div>
          </section>

          <section className="card">
            <div className="section-heading">
              <h2><MessageSquare aria-hidden="true" /> Comments <span className="section-count">{comments.length}</span></h2>
            </div>
            <div className="panel-body">
              {comments.length === 0 ? (
                <p className="muted comment-empty">No comments yet.</p>
              ) : (
                <ul className="comments">
                  {comments.map((c) => (
                    <li key={c._id} className={c.author?.role === 'admin' ? 'from-admin' : ''}>
                      <span className="comment-avatar" aria-hidden="true">
                        {c.author?.name?.[0]?.toUpperCase() || '?'}
                      </span>
                      <div>
                        <div className="comment-meta">
                          <strong>{c.author?.name || 'Deleted user'}</strong>
                          {c.author?.role === 'admin' && <span className="role-tag">Support</span>}
                          <small className="muted">{timeAgo(c.createdAt)}</small>
                        </div>
                        <p>{c.body}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {canComment ? (
                <form onSubmit={handleComment} className="comment-form">
                  <textarea
                    rows={3}
                    aria-label="Comment"
                    placeholder={isAdmin ? 'Reply to the user...' : 'Add more details or ask for an update...'}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    maxLength={2000}
                  />
                  <button className="btn btn-primary" disabled={posting || !commentText.trim()}>
                    {posting ? 'Posting...' : 'Post comment'}
                  </button>
                </form>
              ) : (
                <p className="muted small comment-empty">This ticket is closed. Raise a new ticket if you still need help.</p>
              )}
            </div>
          </section>
        </div>

        <aside className="detail-side">
          {isAdmin && (
            <section className="card">
              <div className="section-heading">
                <h2><SlidersHorizontal aria-hidden="true" /> Manage ticket</h2>
              </div>
              <div className="form panel-body">
                <label>
                  Status
                  <select value={ticket.status} onChange={(e) => handleManage('status', e.target.value)}>
                    {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                  </select>
                </label>
                <label>
                  Priority
                  <select value={ticket.priority} onChange={(e) => handleManage('priority', e.target.value)}>
                    {PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}
                  </select>
                </label>
                <label>
                  Assignee
                  <select
                    value={ticket.assignedTo?._id || ''}
                    onChange={(e) => handleManage('assignedTo', e.target.value || null)}
                  >
                    <option value="">Unassigned</option>
                    {admins.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.name}{a._id === user._id ? ' (me)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>
          )}

          <section className="card">
            <div className="section-heading"><h2>Details</h2></div>
            <dl className="details panel-body">
              <dt>Raised by</dt>
              <dd>{ticket.createdBy?.name}</dd>
              <dt>Created</dt>
              <dd>{formatDate(ticket.createdAt)}</dd>
              <dt>Last updated</dt>
              <dd>{formatDate(ticket.updatedAt)}</dd>
              {ticket.resolvedAt && (
                <>
                  <dt>Resolved</dt>
                  <dd>{formatDate(ticket.resolvedAt)}</dd>
                </>
              )}
              <dt>Assigned to</dt>
              <dd>{ticket.assignedTo?.name || 'Not assigned yet'}</dd>
            </dl>
          </section>

          <section className="card">
            <div className="section-heading"><h2><History aria-hidden="true" /> Activity</h2></div>
            <div className="panel-body">
              <ul className="timeline">
                {activity.map((a) => (
                  <li key={a._id}>
                    <span>{a.message}</span>
                    <small className="muted">{timeAgo(a.createdAt)}</small>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
