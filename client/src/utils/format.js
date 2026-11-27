export const STATUSES = ['open', 'in_progress', 'resolved', 'closed']
export const PRIORITIES = ['low', 'medium', 'high', 'urgent']
export const CATEGORIES = ['technical', 'billing', 'account', 'feature_request', 'other']

export const label = (value) =>
  value ? value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : ''

const toOption = (value) => ({ value, label: label(value) })

export const STATUS_OPTIONS = STATUSES.map(toOption)
export const PRIORITY_OPTIONS = PRIORITIES.map(toOption)
export const CATEGORY_OPTIONS = CATEGORIES.map(toOption)

export function formatDate(value) {
  return new Date(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function timeAgo(value) {
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return new Date(value).toLocaleDateString()
}
