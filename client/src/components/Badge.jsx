import { ArrowDown, ArrowUp, Check, ChevronsUp, Circle, Clock3, Minus, X } from 'lucide-react'
import { label } from '../utils/format'

const statusIcons = { open: Circle, in_progress: Clock3, resolved: Check, closed: X }
const priorityIcons = { low: ArrowDown, medium: Minus, high: ArrowUp, urgent: ChevronsUp }

export function StatusBadge({ status }) {
  const Icon = statusIcons[status]
  return (
    <span className={`badge status-${status}`}>
      {Icon && <Icon aria-hidden="true" />}
      {label(status)}
    </span>
  )
}

export function PriorityBadge({ priority }) {
  const Icon = priorityIcons[priority]
  return (
    <span className={`badge priority-${priority}`}>
      {Icon && <Icon aria-hidden="true" />}
      {label(priority)}
    </span>
  )
}
