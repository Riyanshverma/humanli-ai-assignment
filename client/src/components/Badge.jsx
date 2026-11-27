import { label } from '../utils/format'

export function StatusBadge({ status }) {
  return <span className={`badge status-${status}`}>{label(status)}</span>
}

export function PriorityBadge({ priority }) {
  return <span className={`badge priority-${priority}`}>{label(priority)}</span>
}
