const db = require('../config/db');
const ApiError = require('../utils/ApiError');

const columns = `
  n.id AS "_id", n.recipient_id AS recipient, n.type, n.message,
  n.read, n.created_at AS "createdAt", 0 AS "__v"
`;

async function listNotifications(user, { unreadOnly = false, limit = 20 } = {}) {
  const [items, result] = await Promise.all([
    db.query(
      `SELECT ${columns}, jsonb_build_object('_id', t.id, 'title', t.title, 'status', t.status) AS ticket
       FROM notifications n JOIN tickets t ON t.id = n.ticket_id
       WHERE n.recipient_id = $1 AND (NOT $2::boolean OR NOT n.read)
       ORDER BY n.created_at DESC, n.id DESC LIMIT $3`,
      [user.id, unreadOnly, limit]
    ),
    db.query('SELECT count(*) FROM notifications WHERE recipient_id = $1 AND NOT read', [user.id]),
  ]);
  return { items: items.rows, unread: Number(result.rows[0].count) };
}

async function markRead(id, user) {
  const { rows } = await db.query(
    `UPDATE notifications n SET read = true WHERE n.id = $1 AND n.recipient_id = $2
     RETURNING ${columns}, n.ticket_id AS ticket`,
    [id, user.id]
  );
  if (!rows[0]) throw ApiError.notFound('Notification not found');
  return rows[0];
}

async function markAllRead(user) {
  const { rowCount } = await db.query(
    'UPDATE notifications SET read = true WHERE recipient_id = $1 AND NOT read',
    [user.id]
  );
  return { updated: rowCount };
}

function insertNotifications(recipientIds, ticketId, type, message) {
  return db.query(
    `INSERT INTO notifications (recipient_id, ticket_id, type, message)
     SELECT u.id, t.id, $3, $4 FROM users u CROSS JOIN tickets t
     WHERE u.id = ANY($1::uuid[]) AND t.id = $2`,
    [recipientIds, ticketId, type, message]
  );
}

module.exports = { listNotifications, markRead, markAllRead, insertNotifications };
