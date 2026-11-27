const db = require('../config/db');
const { EVENTS, withTicketEvents } = require('../events');
const ApiError = require('../utils/ApiError');
const { ROLES, TICKET_STATUS } = require('../utils/constants');

const ticketColumns = `
  t.id AS "_id", t.title, t.description, t.category, t.priority, t.status,
  t.resolved_at AS "resolvedAt", t.comment_count AS "commentCount",
  t.created_at AS "createdAt", t.updated_at AS "updatedAt",
  CASE WHEN owner.id IS NOT NULL
    THEN jsonb_build_object('_id', owner.id, 'name', owner.name, 'email', owner.email)
  END AS "createdBy",
  CASE WHEN assignee.id IS NOT NULL
    THEN jsonb_build_object('_id', assignee.id, 'name', assignee.name, 'email', assignee.email)
  END AS "assignedTo"
`;
const ticketJoins = `
  LEFT JOIN users owner ON owner.id = t.created_by
  LEFT JOIN users assignee ON assignee.id = t.assigned_to
`;

const sortColumns = {
  createdAt: 't.created_at',
  updatedAt: 't.updated_at',
  priority: 't.priority',
  title: 't.title COLLATE "C"',
};
const updateColumns = {
  title: 'title',
  description: 'description',
  category: 'category',
  priority: 'priority',
  status: 'status',
  assignedTo: 'assigned_to',
  resolvedAt: 'resolved_at',
};

const isAdmin = (user) => user.role === ROLES.ADMIN;
const isOwner = (ticket, user) => ticket.created_by === user.id;

async function getAccessibleTicket(id, user, client = db) {
  const { rows: [ticket] } = await client.query(
    `SELECT * FROM tickets WHERE id = $1${client === db ? '' : ' FOR UPDATE'}`,
    [id]
  );
  if (!ticket || (!isAdmin(user) && !isOwner(ticket, user))) {
    throw ApiError.notFound('Ticket not found');
  }
  return ticket;
}

async function getTicketView(id, client, ownerId = null) {
  const { rows } = await client.query(
    `SELECT ${ticketColumns}
     FROM tickets t ${ticketJoins}
     WHERE t.id = $1 AND ($2::uuid IS NULL OR t.created_by = $2)`,
    [id, ownerId]
  );
  return rows[0];
}

async function getOne(id, user) {
  const ticket = await getTicketView(id, db, isAdmin(user) ? null : user.id);
  if (!ticket) throw ApiError.notFound('Ticket not found');
  return ticket;
}

async function listTickets(params, user) {
  const { page, limit, status, priority, category, assignedTo, createdBy, search, sort } = params;
  const values = [];
  const conditions = [];
  function bind(value) {
    values.push(value);
    return '$' + values.length;
  }

  const ownerId = isAdmin(user) ? createdBy : user.id;
  if (ownerId) conditions.push(`t.created_by = ${bind(ownerId)}`);
  if (status) conditions.push(`t.status = ${bind(status)}`);
  if (priority) conditions.push(`t.priority = ${bind(priority)}`);
  if (category) conditions.push(`t.category = ${bind(category)}`);
  if (assignedTo && isAdmin(user)) {
    if (assignedTo === 'none') conditions.push('t.assigned_to IS NULL');
    else conditions.push(`t.assigned_to = ${bind(assignedTo === 'me' ? user.id : assignedTo)}`);
  }
  if (search) {
    const pattern = bind('%' + search.replace(/[!%_]/g, '!$&') + '%');
    conditions.push(`(t.title ILIKE ${pattern} ESCAPE '!' OR t.description ILIKE ${pattern} ESCAPE '!')`);
  }

  const direction = sort.startsWith('-') ? 'DESC' : 'ASC';
  const sortColumn = sortColumns[sort.replace(/^-/, '')];
  const orderBy = `${sortColumn} ${direction}, t.id ${direction}`;
  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const pageSize = bind(limit);
  const offset = bind((BigInt(page - 1) * BigInt(limit)).toString());

  const { rows } = await db.query(
    `WITH matching AS NOT MATERIALIZED (SELECT t.* FROM tickets t ${where})
     SELECT ${ticketColumns}, totals.total
     FROM (SELECT count(*) AS total FROM matching) totals
     LEFT JOIN LATERAL (
       SELECT t.* FROM matching t ORDER BY ${orderBy} LIMIT ${pageSize} OFFSET ${offset}
     ) t ON true
     ${ticketJoins}
     ORDER BY ${orderBy}`,
    values
  );
  const total = Number(rows[0].total);
  const items = rows[0]._id ? rows.map(({ total, ...ticket }) => ticket) : [];
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 } };
}

function ticketEventData(ticket) {
  return {
    _id: ticket.id,
    title: ticket.title,
    priority: ticket.priority,
    createdBy: ticket.created_by,
    assignedTo: ticket.assigned_to,
  };
}

async function createTicket({ title, description, category = 'other', priority = 'medium' }, user) {
  return withTicketEvents(async (client, record) => {
    const { rows: [ticket] } = await client.query(
      `INSERT INTO tickets (title, description, category, priority, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [title, description, category, priority, user.id]
    );
    await record(EVENTS.TICKET_CREATED, { ticket: ticketEventData(ticket), actor: user });
    return getTicketView(ticket.id, client);
  });
}

function diff(ticket, updates) {
  const changes = {};
  for (const [field, value] of Object.entries(updates)) {
    const current = ticket[updateColumns[field]];
    if (current !== value) changes[field] = { from: current, to: value };
  }
  return changes;
}

async function updateTicketRow(client, id, updates) {
  const entries = Object.entries(updates);
  const assignments = entries.map(([field], index) => `${updateColumns[field]} = $${index + 2}`);
  const { rows } = await client.query(
    `UPDATE tickets SET ${assignments.join(', ')}, updated_at = clock_timestamp()
     WHERE id = $1 RETURNING *`,
    [id, ...entries.map(([, value]) => value)]
  );
  return rows[0];
}

async function updateTicket(id, updates, user) {
  return withTicketEvents(async (client, record) => {
    const ticket = await getAccessibleTicket(id, user, client);
    if (!isOwner(ticket, user)) {
      throw ApiError.forbidden('Only the person who raised the ticket can edit it');
    }
    if (ticket.status !== TICKET_STATUS.OPEN) {
      throw ApiError.conflict('Tickets can only be edited while they are still open');
    }

    const changes = diff(ticket, updates);
    if (Object.keys(changes).length) {
      const updated = await updateTicketRow(client, id, updates);
      await record(EVENTS.TICKET_UPDATED, { ticket: ticketEventData(updated), actor: user, changes });
    }
    return getTicketView(id, client);
  });
}

async function manageTicket(id, updates, user) {
  return withTicketEvents(async (client, record) => {
    const ticket = await getAccessibleTicket(id, user, client);
    let assignee = null;
    if (updates.assignedTo) {
      const { rows } = await client.query(
        'SELECT id, name FROM users WHERE id = $1 AND role = $2 FOR SHARE',
        [updates.assignedTo, ROLES.ADMIN]
      );
      assignee = rows[0];
      if (!assignee) throw ApiError.badRequest('Tickets can only be assigned to an admin');
      updates = { ...updates, assignedTo: assignee.id };
    }

    const changes = diff(ticket, updates);
    if (!Object.keys(changes).length) return getTicketView(id, client);

    if (changes.status && updates.status === TICKET_STATUS.RESOLVED) {
      updates = { ...updates, resolvedAt: new Date() };
    } else if (changes.status && updates.status !== TICKET_STATUS.CLOSED) {
      updates = { ...updates, resolvedAt: null };
    }
    const updated = await updateTicketRow(client, id, updates);
    const payload = { ticket: ticketEventData(updated), actor: user };

    if (changes.status) {
      await record(EVENTS.TICKET_STATUS_CHANGED, { ...payload, ...changes.status });
      if (updates.status === TICKET_STATUS.RESOLVED) {
        await record(EVENTS.TICKET_RESOLVED, payload);
      }
    }
    if (changes.assignedTo) await record(EVENTS.TICKET_ASSIGNED, { ...payload, assignee });
    if (changes.priority) {
      await record(EVENTS.TICKET_UPDATED, { ...payload, changes: { priority: changes.priority } });
    }
    return getTicketView(id, client);
  });
}

async function deleteTicket(id, user) {
  await withTicketEvents(async (client, record) => {
    const ticket = await getAccessibleTicket(id, user, client);
    if (!isAdmin(user) && ticket.status !== TICKET_STATUS.OPEN) {
      throw ApiError.conflict('You can only delete a ticket before support starts working on it');
    }
    await client.query('DELETE FROM tickets WHERE id = $1', [id]);
    await record(EVENTS.TICKET_DELETED, { ticket: ticketEventData(ticket), actor: user });
  });
}

async function getActivity(id, user) {
  const ticket = await getAccessibleTicket(id, user);
  const { rows } = await db.query(
    `SELECT a.id AS "_id", a.ticket_ref AS ticket, a.action, a.message, a.meta,
            a.created_at AS "createdAt", 0 AS "__v",
            CASE WHEN u.id IS NOT NULL
              THEN jsonb_build_object('_id', u.id, 'name', u.name, 'role', u.role)
            END AS actor
     FROM activity_logs a LEFT JOIN users u ON u.id = a.actor_id
     WHERE a.ticket_ref = $1 ORDER BY a.created_at, a.id`,
    [ticket.id]
  );
  return rows;
}

async function getStats(user) {
  const { rows } = await db.query(
    `SELECT status, priority, category, count(*) AS count,
            count(*) FILTER (WHERE assigned_to IS NULL AND status IN ('open', 'in_progress')) AS unassigned,
            round(avg(extract(epoch FROM (resolved_at - created_at))) / 3600, 1) AS "avgResolutionHours"
     FROM tickets
     WHERE $1::uuid IS NULL OR created_by = $1
     GROUP BY GROUPING SETS ((), (status), (priority), (category))`,
    [isAdmin(user) ? null : user.id]
  );

  const stats = {
    total: 0,
    byStatus: { open: 0, in_progress: 0, resolved: 0, closed: 0 },
    byPriority: { low: 0, medium: 0, high: 0, urgent: 0 },
    byCategory: {},
    unassigned: 0,
    avgResolutionHours: null,
  };
  for (const row of rows) {
    const count = Number(row.count);
    if (row.status) stats.byStatus[row.status] = count;
    else if (row.priority) stats.byPriority[row.priority] = count;
    else if (row.category) stats.byCategory[row.category] = count;
    else {
      stats.total = count;
      stats.unassigned = Number(row.unassigned);
      stats.avgResolutionHours = row.avgResolutionHours === null ? null : Number(row.avgResolutionHours);
    }
  }
  return stats;
}

module.exports = {
  getAccessibleTicket,
  getOne,
  listTickets,
  createTicket,
  updateTicket,
  manageTicket,
  deleteTicket,
  getActivity,
  getStats,
  ticketEventData,
};
