import { useState } from 'react'
import { CATEGORIES, PRIORITIES, label } from '../utils/format'

const empty = { title: '', description: '', category: 'technical', priority: 'medium' }

export default function TicketForm({ initial = empty, submitLabel = 'Submit', onSubmit, onCancel }) {
  const [form, setForm] = useState({ ...empty, ...initial })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await onSubmit({
        title: form.title,
        description: form.description,
        category: form.category,
        priority: form.priority,
      })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      {error && <div className="alert alert-error">{error}</div>}

      <label>
        Title
        <input
          value={form.title}
          onChange={update('title')}
          placeholder="Short summary of the problem"
          minLength={5}
          maxLength={150}
          required
        />
      </label>

      <label>
        Description
        <textarea
          rows={6}
          value={form.description}
          onChange={update('description')}
          placeholder="What happened? What did you expect? Any steps to reproduce?"
          minLength={10}
          maxLength={5000}
          required
        />
      </label>

      <div className="form-row">
        <label>
          Category
          <select value={form.category} onChange={update('category')}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {label(c)}
              </option>
            ))}
          </select>
        </label>

        <label>
          Priority
          <select value={form.priority} onChange={update('priority')}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {label(p)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  )
}
