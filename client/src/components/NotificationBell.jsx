import { Bell } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { notificationApi } from '../api'
import { timeAgo } from '../utils/format'

const POLL_MS = 30000

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)
  const ref = useRef(null)
  const triggerRef = useRef(null)
  const panelId = useId()
  const navigate = useNavigate()

  const load = useCallback(() => {
    notificationApi
      .list()
      .then((res) => {
        setItems(res.data)
        setUnread(res.unread)
      })
      .catch(() => {})
  }, [])

  // simple polling is enough here; websockets would be overkill for this app
  useEffect(() => {
    load()
    const timer = setInterval(load, POLL_MS)
    return () => clearInterval(timer)
  }, [load])

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const closePanel = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  const handleKeyDown = (event) => {
    if (open && event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closePanel()
    }
  }

  const openNotification = async (n) => {
    if (!n.read) {
      await notificationApi.markRead(n._id)
      load()
    }
    closePanel()
    if (n.ticket) navigate(`/tickets/${n.ticket._id}`)
  }

  const markAll = async () => {
    await notificationApi.markAllRead()
    load()
  }

  return (
    <div className="bell" ref={ref} onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        className="btn btn-ghost btn-sm bell-button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread > 0 ? 'Notifications (' + unread + ' unread)' : 'Notifications'}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
      >
        <Bell aria-hidden="true" />
        {unread > 0 && <span className="bell-count" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div id={panelId} className="bell-menu">
          <div className="bell-header">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button className="link-button" onClick={markAll}>
                Mark all read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="muted bell-empty">Nothing yet.</p>
          ) : (
            <ul>
              {items.map((n) => (
                <li key={n._id} className={n.read ? '' : 'unread'}>
                  <button type="button" className="notification-item" onClick={() => openNotification(n)}>
                    <span>{n.message}</span>
                    <small className="muted">{timeAgo(n.createdAt)}{!n.read && ' · Unread'}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
