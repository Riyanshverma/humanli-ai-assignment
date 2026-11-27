const db = require('../config/db');
const { EVENTS, withTicketEvents } = require('../events');
const ApiError = require('../utils/ApiError');
const { ROLES, TICKET_STATUS } = require('../utils/constants');
const { getAccessibleTicket, ticketEventData } = require('./ticket.service');

const commentColumns = `
  c.id AS "_id", c.ticket_id AS ticket, c.body,
  c.created_at AS "createdAt", c.updated_at AS "updatedAt",
  CASE WHEN u.id IS NOT NULL
    THEN jsonb_build_object('_id', u.id, 'name', u.name, 'role', u.role)
  END AS author
`;

async function listComments(ticketId, user) {
  const ticket = await getAccessibleTicket(ticketId, user);
  const { rows } = await db.query(
    `SELECT ${commentColumns}
     FROM comments c LEFT JOIN users u ON u.id = c.author_id
     WHERE c.ticket_id = $1 ORDER BY c.created_at, c.id`,
    [ticket.id]
  );
  return rows;
}

async function addComment(ticketId, { body }, user) {
  return withTicketEvents(async (client, record) => {
    const ticket = await getAccessibleTicket(ticketId, user, client);
    if (ticket.status === TICKET_STATUS.CLOSED && user.role !== ROLES.ADMIN) {
      throw ApiError.conflict('This ticket is closed. Please raise a new ticket if you need more help.');
    }

    const { rows: [comment] } = await client.query(
      `WITH c AS (
         INSERT INTO comments (ticket_id, author_id, body)
         VALUES ($1, $2, $3) RETURNING *
       )
       SELECT ${commentColumns} FROM c JOIN users u ON u.id = c.author_id`,
      [ticketId, user.id, body]
    );
    await client.query(
      `UPDATE tickets SET comment_count = comment_count + 1, updated_at = clock_timestamp()
       WHERE id = $1`,
      [ticketId]
    );
    await record(EVENTS.COMMENT_ADDED, { ticket: ticketEventData(ticket), comment, actor: user });
    return comment;
  });
}

module.exports = { listComments, addComment };
