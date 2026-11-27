import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import TicketForm from '../components/TicketForm'
import { ticketApi } from '../api'
import { errorMessage } from '../api/client'

export default function NewTicket() {
  const navigate = useNavigate()

  const handleSubmit = async (data) => {
    try {
      const ticket = await ticketApi.create(data)
      navigate(`/tickets/${ticket._id}`)
    } catch (err) {
      throw new Error(errorMessage(err))
    }
  }

  return (
    <div className="narrow">
      <Link to="/tickets" className="back-link"><ArrowLeft aria-hidden="true" /> Back to tickets</Link>
      <h1>Raise a ticket</h1>
      <p className="muted">Give us as much detail as you can and we'll get back to you.</p>
      <div className="card panel-body">
        <TicketForm submitLabel="Create ticket" onSubmit={handleSubmit} onCancel={() => navigate(-1)} />
      </div>
    </div>
  )
}
