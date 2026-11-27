const { randomUUID } = require('node:crypto');
const { seed } = require('../scripts/seed');
const db = require('../src/config/db');
const { eventBus } = require('../src/events');
const { api, auth, createAdmin, createUser, createTicket } = require('./helpers');

describe('PostgreSQL integration', () => {
  it('treats email addresses as case-insensitively unique', async () => {
    const { user } = await createUser({ email: 'mixed@example.com' });
    const response = await api().post('/api/v1/auth/register').send({
      name: 'Duplicate User', email: 'MiXeD@EXAMPLE.COM', password: 'Password1',
    });
    expect(response.status).toBe(409);
    await expect(db.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)',
      ['Duplicate User', user.email.toUpperCase(), 'unused']
    )).rejects.toMatchObject({ code: '23505', constraint: 'users_email_unique' });
  });

  it('seeds the accounts and their ticket history without duplicates', async () => {
    const accounts = [
      { email: 'user.01@gmail.com', password: 'Demouser.01', role: 'user' },
      { email: 'user.02@gmail.com', password: 'Demouser.02', role: 'user' },
      { email: 'admin.01@gmail.com', password: 'Demoadmin.01', role: 'admin' },
    ];

    async function readSeed() {
      const { rows: [data] } = await db.query(`
        SELECT
          (SELECT jsonb_agg(id ORDER BY id) FROM users) AS users,
          (SELECT jsonb_agg(t.id ORDER BY t.id) FROM tickets t
            WHERE comment_count = (SELECT count(*) FROM comments c WHERE c.ticket_id = t.id)) AS tickets,
          (SELECT count(*)::int FROM comments) AS comments,
          (SELECT count(*)::int FROM activity_logs) AS activity,
          (SELECT count(*)::int FROM notifications) AS notifications
      `);
      return data;
    }

    await db.transaction(seed);
    const first = await readSeed();
    await db.transaction(seed);
    expect(await readSeed()).toEqual(first);
    expect(first.users).toHaveLength(3);
    expect(first.tickets).toHaveLength(4);
    expect(first).toMatchObject({
      comments: 6,
      activity: 17,
      notifications: 6,
    });

    for (const { email, password, role } of accounts) {
      const login = await api().post('/api/v1/auth/login').send({ email, password });
      expect(login.status).toBe(200);
      expect(login.body.data.user).toMatchObject({ email, role });
      const headers = auth(login.body.data.token);
      const tickets = await api().get('/api/v1/tickets').set(headers);
      const expectedCount = role === 'admin' ? 4 : 2;
      expect(tickets.body.pagination.total).toBe(expectedCount);
      const notifications = await api().get('/api/v1/notifications').set(headers);
      expect(notifications.body.data.length).toBeGreaterThan(0);
    }
  });

  it('preserves an existing account and rolls back the seed on a role conflict', async () => {
    const { user } = await createUser({ email: 'admin.01@gmail.com' });

    await expect(db.transaction(seed)).rejects.toThrow('the existing account has a different role');

    const { rows } = await db.query('SELECT id AS "_id", email, role FROM users');
    expect(rows).toEqual([{ _id: user._id, email: user.email, role: 'user' }]);
  });

  it('returns 400 for malformed IDs and 404 for unknown IDs', async () => {
    const { token } = await createAdmin();
    const request = (path) => api().get(path).set(auth(token));
    expect((await request('/api/v1/tickets/123')).status).toBe(400);
    expect((await request('/api/v1/tickets/' + randomUUID())).status).toBe(404);
    expect((await request('/api/v1/tickets?assignedTo=bad-id')).status).toBe(400);
    const mark = (id) => api().patch(`/api/v1/notifications/${id}/read`).set(auth(token));
    expect((await mark('bad-id')).status).toBe(400);
    expect((await mark(randomUUID())).status).toBe(404);
  });

  it('cascades ticket deletion while keeping the audit trail', async () => {
    const owner = await createUser();
    const admin = await createAdmin();
    const ticket = await createTicket(owner.token);
    const comment = await api().post(`/api/v1/tickets/${ticket._id}/comments`)
      .set(auth(admin.token)).send({ body: 'We are investigating.' });
    expect(comment.status).toBe(201);
    await eventBus.idle();

    const readRelated = () => db.query(
      `SELECT (SELECT count(*)::int FROM comments WHERE ticket_id = $1) AS comments,
              (SELECT count(*)::int FROM notifications WHERE ticket_id = $1) AS notifications`,
      [ticket._id]
    );
    expect((await readRelated()).rows[0]).toEqual({ comments: 1, notifications: 2 });

    const response = await api().delete(`/api/v1/tickets/${ticket._id}`).set(auth(admin.token));
    expect(response.status).toBe(204);
    expect((await readRelated()).rows[0]).toEqual({ comments: 0, notifications: 0 });

    const { rows } = await db.query(
      'SELECT action, ticket_id FROM activity_logs WHERE ticket_ref = $1 ORDER BY created_at, id',
      [ticket._id]
    );
    expect(rows).toEqual([
      { action: 'ticket.created', ticket_id: null },
      { action: 'comment.added', ticket_id: null },
      { action: 'ticket.deleted', ticket_id: null },
    ]);
    const recent = await api().get('/api/v1/admin/activity').set(auth(admin.token));
    expect(recent.body.data[0]).toMatchObject({ action: 'ticket.deleted', ticket: null });
  });

  it('returns the complete statistics shape with defaults and owner scope', async () => {
    const owner = await createUser();
    const other = await createUser();
    const stats = () => api().get('/api/v1/tickets/stats').set(auth(owner.token));
    const empty = {
      total: 0,
      byStatus: { open: 0, in_progress: 0, resolved: 0, closed: 0 },
      byPriority: { low: 0, medium: 0, high: 0, urgent: 0 },
      byCategory: {},
      unassigned: 0,
      avgResolutionHours: null,
    };
    expect((await stats()).body.data).toEqual(empty);
    await createTicket(other.token, { priority: 'urgent' });
    await createTicket(owner.token, { priority: 'high', category: 'billing' });
    expect((await stats()).body.data).toEqual({
      ...empty,
      total: 1,
      byStatus: { ...empty.byStatus, open: 1 },
      byPriority: { ...empty.byPriority, high: 1 },
      byCategory: { billing: 1 },
      unassigned: 1,
    });
  });

  it('uses the priority enum order in both directions and searches literal wildcards', async () => {
    const { token } = await createUser();
    await createTicket(token, { priority: 'high', title: 'Login fails sometimes' });
    await createTicket(token, { priority: 'low', title: 'Downloads stop at 100%_done' });
    await createTicket(token, { priority: 'urgent', title: 'Payments stop at 100X_done' });
    await createTicket(token, { priority: 'medium', title: 'Uploads freeze at 100%%done' });

    const list = (query) => api().get('/api/v1/tickets').query(query).set(auth(token));
    const priorities = async (sort) => (await list({ sort })).body.data.map((ticket) => ticket.priority);
    expect(await priorities('priority')).toEqual(['low', 'medium', 'high', 'urgent']);
    expect(await priorities('-priority')).toEqual(['urgent', 'high', 'medium', 'low']);
    expect((await list({ search: '%_DONE' })).body.data.map((ticket) => ticket.priority)).toEqual(['low']);
  });

  it('accepts Unicode ticket text and rejects an unsupported null character', async () => {
    const { token } = await createUser();
    const post = (title) => api().post('/api/v1/tickets').set(auth(token)).send({
      title, description: '📌'.repeat(10),
    });
    expect((await post('🩹🛠️ Ticket')).status).toBe(201);
    expect((await post('Printer\u0000 jam')).status).toBe(400);
  });

  it('validates pagination bounds and returns an empty out-of-range page', async () => {
    const { token } = await createUser();
    await createTicket(token);
    const list = (query) => api().get('/api/v1/tickets').query(query).set(auth(token));
    for (const query of [{ page: 0 }, { page: 1.5 }, { limit: 0 }, { limit: 101 }]) {
      expect((await list(query)).status).toBe(400);
    }
    const response = await list({ page: 2, limit: 100 });
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.pagination).toEqual({ page: 2, limit: 100, total: 1, totalPages: 1 });
  });

  it('clears the resolution timestamp when a resolved ticket is reopened', async () => {
    const { token } = await createAdmin();
    const ticket = await createTicket(token);
    const manage = (status) => api().patch(`/api/v1/tickets/${ticket._id}/manage`)
      .set(auth(token)).send({ status });
    expect((await manage('resolved')).body.data.resolvedAt).toBeTruthy();
    expect((await manage('open')).body.data).toMatchObject({ status: 'open', resolvedAt: null });
  });

  it('applies role changes and account deletion to an existing token', async () => {
    const { user, token } = await createAdmin();
    const list = () => api().get('/api/v1/admin/users').set(auth(token));
    expect((await list()).status).toBe(200);
    await db.query("UPDATE users SET role = 'user' WHERE id = $1", [user._id]);
    expect((await list()).status).toBe(403);
    await db.query('DELETE FROM users WHERE id = $1', [user._id]);
    expect((await list()).status).toBe(401);
  });

  it('rolls back ticket and comment writes if their activity insert fails', async () => {
    const { token } = await createUser();
    const ticket = await createTicket(token);
    await eventBus.idle();
    await db.query(`
      ALTER TABLE activity_logs ADD CONSTRAINT reject_test_activity
        CHECK (action NOT IN ('ticket.updated', 'comment.added'))
    `);
    try {
      const update = await api().patch(`/api/v1/tickets/${ticket._id}`)
        .set(auth(token)).send({ priority: 'urgent' });
      expect(update.status).toBe(500);
      const comment = await api().post(`/api/v1/tickets/${ticket._id}/comments`)
        .set(auth(token)).send({ body: 'This should be rolled back.' });
      expect(comment.status).toBe(500);
      const stored = await api().get(`/api/v1/tickets/${ticket._id}`).set(auth(token));
      expect(stored.body.data).toMatchObject({ priority: 'medium', commentCount: 0 });
      const comments = await api().get(`/api/v1/tickets/${ticket._id}/comments`).set(auth(token));
      expect(comments.body.data).toEqual([]);
    } finally {
      await db.query('ALTER TABLE activity_logs DROP CONSTRAINT reject_test_activity');
    }
  });

  it('reports readiness based on the database probe', async () => {
    expect((await api().get('/api/v1/health')).body).toMatchObject({ status: 'ok' });
    const query = vi.spyOn(db, 'query').mockRejectedValueOnce(new Error('Database unavailable'));
    try {
      const response = await api().get('/api/v1/health');
      expect(response.status).toBe(503);
      expect(response.body).toMatchObject({ status: 'error', uptime: expect.any(Number) });
    } finally {
      query.mockRestore();
    }
  });
});
