const EVENTS = require('./eventTypes');

const readable = (status) => status.replace('_', ' ');

const describe = {
  [EVENTS.TICKET_CREATED]: ({ actor }) => `${actor.name} created the ticket`,
  [EVENTS.TICKET_UPDATED]: ({ actor, changes }) =>
    `${actor.name} updated ${Object.keys(changes).join(', ')}`,
  [EVENTS.TICKET_STATUS_CHANGED]: ({ actor, from, to }) =>
    `${actor.name} changed status from ${readable(from)} to ${readable(to)}`,
  [EVENTS.TICKET_RESOLVED]: ({ actor }) => `${actor.name} marked the ticket as resolved`,
  [EVENTS.TICKET_ASSIGNED]: ({ actor, assignee }) =>
    assignee ? `${actor.name} assigned the ticket to ${assignee.name}` : `${actor.name} unassigned the ticket`,
  [EVENTS.TICKET_DELETED]: ({ actor, ticket }) =>
    `${actor.name} deleted ticket "${ticket.title}"`,
  [EVENTS.COMMENT_ADDED]: ({ actor }) => `${actor.name} added a comment`,
};

function buildMeta(name, payload) {
  switch (name) {
    case EVENTS.TICKET_UPDATED:
      return { changes: payload.changes };
    case EVENTS.TICKET_STATUS_CHANGED:
      return { from: payload.from, to: payload.to };
    case EVENTS.TICKET_ASSIGNED:
      return { assignee: payload.assignee ? payload.assignee.id : null };
    case EVENTS.COMMENT_ADDED:
      return { comment: payload.comment._id };
    case EVENTS.TICKET_DELETED:
      return { title: payload.ticket.title };
    default:
      return {};
  }
}

module.exports = function writeActivity(client, name, payload, occurredAt = null) {
  return client.query(
    `INSERT INTO activity_logs (ticket_id, ticket_ref, actor_id, action, message, meta, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, clock_timestamp()))`,
    [
      name === EVENTS.TICKET_DELETED ? null : payload.ticket._id,
      payload.ticket._id,
      payload.actor.id,
      name,
      describe[name](payload),
      buildMeta(name, payload),
      occurredAt,
    ]
  );
};
