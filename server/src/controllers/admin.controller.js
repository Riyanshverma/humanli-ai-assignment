const db = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../utils/constants');

// used by the frontend to fill the "assign to" dropdown and the user filter
const listUsers = asyncHandler(async (req, res) => {
  const role = Object.values(ROLES).includes(req.query.role) ? req.query.role : null;
  const { rows } = await db.query(
    `SELECT id AS "_id", name, email, role, created_at AS "createdAt"
     FROM users WHERE $1::text IS NULL OR role = $1 ORDER BY name COLLATE "C"`,
    [role]
  );
  res.json({ success: true, data: rows });
});

const recentActivity = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.abs(Math.trunc(Number(req.query.limit))) || 20, 100);
  const { rows } = await db.query(
    `SELECT a.id AS "_id", a.action, a.message, a.meta, a.created_at AS "createdAt", 0 AS "__v",
            CASE WHEN u.id IS NOT NULL
              THEN jsonb_build_object('_id', u.id, 'name', u.name, 'role', u.role)
            END AS actor,
            CASE WHEN t.id IS NOT NULL THEN jsonb_build_object('_id', t.id, 'title', t.title) END AS ticket
     FROM activity_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     LEFT JOIN tickets t ON t.id = a.ticket_id
     ORDER BY a.created_at DESC, a.id DESC LIMIT $1`,
    [limit]
  );
  res.json({ success: true, data: rows });
});

module.exports = { listUsers, recentActivity };
