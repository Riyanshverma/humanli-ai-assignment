const { api, createUser, createAdmin, auth, createTicket } = require('./helpers');
const { eventBus } = require('../src/events');
const db = require('../src/config/db');

describe('Events, activity log and notifications', () => {
  it('logs the full life of a ticket', async () => {
    const owner = await createUser();
    const admin = await createAdmin();
    const ticket = await createTicket(owner.token);

    await api()
      .patch(`/api/v1/tickets/${ticket._id}`)
      .set(auth(owner.token))
      .send({ priority: 'high' });
    await api()
      .post(`/api/v1/tickets/${ticket._id}/comments`)
      .set(auth(admin.token))
      .send({ body: 'On it.' });
    await api()
      .patch(`/api/v1/tickets/${ticket._id}/manage`)
      .set(auth(admin.token))
      .send({ status: 'resolved' });

    await eventBus.idle();

    const res = await api().get(`/api/v1/tickets/${ticket._id}/activity`).set(auth(owner.token));
    expect(res.body.data.map((log) => log.action)).toEqual([
      'ticket.created',
      'ticket.updated',
      'comment.added',
      'ticket.status_changed',
      'ticket.resolved',
    ]);
    expect(res.body.data[3].meta).toEqual({ from: 'open', to: 'resolved' });
  });

  it('notifies admins about a new ticket', async () => {
    const admin1 = await createAdmin();
    const admin2 = await createAdmin();
    const owner = await createUser();

    await createTicket(owner.token);
    await eventBus.idle();

    const { rows: notes } = await db.query("SELECT recipient_id FROM notifications WHERE type = 'ticket.created'");
    expect(notes.map((n) => n.recipient_id).sort()).toEqual(
      [String(admin1.user._id), String(admin2.user._id)].sort()
    );
  });

  it('notifies the owner when an admin replies or resolves, but not about their own actions', async () => {
    const admin = await createAdmin();
    const owner = await createUser();
    const ticket = await createTicket(owner.token);

    await api()
      .post(`/api/v1/tickets/${ticket._id}/comments`)
      .set(auth(owner.token))
      .send({ body: 'Adding a screenshot description.' });
    await api()
      .post(`/api/v1/tickets/${ticket._id}/comments`)
      .set(auth(admin.token))
      .send({ body: 'Thanks, that helps.' });
    await api()
      .patch(`/api/v1/tickets/${ticket._id}/manage`)
      .set(auth(admin.token))
      .send({ status: 'resolved' });

    await eventBus.idle();

    const res = await api().get('/api/v1/notifications').set(auth(owner.token));
    const types = res.body.data.map((n) => n.type);

    expect(types).toEqual(expect.arrayContaining(['comment.added', 'ticket.resolved']));
    // resolved sends its own message, so no extra "status changed" one
    expect(types).not.toContain('ticket.status_changed');
    expect(res.body.unread).toBe(types.length);
  });

  it('marks notifications as read', async () => {
    const admin = await createAdmin();
    const owner = await createUser();
    await createTicket(owner.token);
    await createTicket(owner.token);
    await eventBus.idle();

    const list = await api().get('/api/v1/notifications').set(auth(admin.token));
    expect(list.body.unread).toBe(2);

    const one = await api()
      .patch(`/api/v1/notifications/${list.body.data[0]._id}/read`)
      .set(auth(admin.token));
    expect(one.body.data.read).toBe(true);

    // someone else can't touch it
    const other = await api()
      .patch(`/api/v1/notifications/${list.body.data[1]._id}/read`)
      .set(auth(owner.token));
    expect(other.status).toBe(404);

    await api().patch('/api/v1/notifications/read-all').set(auth(admin.token));
    const after = await api().get('/api/v1/notifications').set(auth(admin.token));
    expect(after.body.unread).toBe(0);
  });

  it('keeps the request working when a handler throws', async () => {
    const owner = await createUser();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    eventBus.subscribe('ticket.created', async function brokenHandler() {
      throw new Error('boom');
    });

    const res = await api()
      .post('/api/v1/tickets')
      .set(auth(owner.token))
      .send({ title: 'Still gets created', description: 'Even though a listener blows up.' });
    await eventBus.idle();

    expect(res.status).toBe(201);
    const { rows } = await db.query("SELECT count(*)::int FROM activity_logs WHERE action = 'ticket.created'");
    expect(rows[0].count).toBe(1);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
