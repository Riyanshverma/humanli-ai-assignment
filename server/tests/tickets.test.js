const { api, createUser, createAdmin, auth, createTicket } = require('./helpers');

describe('Tickets - user', () => {
  it('creates a ticket with sensible defaults', async () => {
    const { token, user } = await createUser();
    const res = await api()
      .post('/api/v1/tickets')
      .set(auth(token))
      .send({ title: 'Cannot log in', description: 'I get an error after entering my password.' });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      status: 'open',
      priority: 'medium',
      category: 'other',
    });
    expect(res.body.data.createdBy._id).toBe(String(user._id));
  });

  it('does not let a user set status when creating', async () => {
    const { token } = await createUser();
    const ticket = await createTicket(token, { status: 'resolved' });

    expect(ticket.status).toBe('open');
  });

  it('rejects invalid ticket data', async () => {
    const { token } = await createUser();
    const res = await api()
      .post('/api/v1/tickets')
      .set(auth(token))
      .send({ title: 'Hi', description: 'short', priority: 'critical' });

    expect(res.status).toBe(400);
  });

  it('only lists the user\'s own tickets', async () => {
    const alice = await createUser();
    const bob = await createUser();
    await createTicket(alice.token, { title: 'Alice ticket one' });
    await createTicket(alice.token, { title: 'Alice ticket two' });
    await createTicket(bob.token, { title: 'Bob ticket here' });

    const res = await api().get('/api/v1/tickets').set(auth(alice.token));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.pagination.total).toBe(2);
  });

  it('hides other users\' tickets behind a 404', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const ticket = await createTicket(alice.token);

    const res = await api().get(`/api/v1/tickets/${ticket._id}`).set(auth(bob.token));
    expect(res.status).toBe(404);
  });

  it('returns 400 for a malformed id', async () => {
    const { token } = await createUser();
    const res = await api().get('/api/v1/tickets/123').set(auth(token));
    expect(res.status).toBe(400);
  });

  it('lets the owner edit an open ticket', async () => {
    const { token } = await createUser();
    const ticket = await createTicket(token);

    const res = await api()
      .patch(`/api/v1/tickets/${ticket._id}`)
      .set(auth(token))
      .send({ title: 'Printer still not working', priority: 'high' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ title: 'Printer still not working', priority: 'high' });
  });

  it('blocks edits once an admin has started working on it', async () => {
    const { token } = await createUser();
    const admin = await createAdmin();
    const ticket = await createTicket(token);

    await api()
      .patch(`/api/v1/tickets/${ticket._id}/manage`)
      .set(auth(admin.token))
      .send({ status: 'in_progress' });

    const res = await api()
      .patch(`/api/v1/tickets/${ticket._id}`)
      .set(auth(token))
      .send({ title: 'Changed my mind on this' });

    expect(res.status).toBe(409);
  });

  it('lets the owner delete an open ticket', async () => {
    const { token } = await createUser();
    const ticket = await createTicket(token);

    const res = await api().delete(`/api/v1/tickets/${ticket._id}`).set(auth(token));
    expect(res.status).toBe(204);

    const after = await api().get(`/api/v1/tickets/${ticket._id}`).set(auth(token));
    expect(after.status).toBe(404);
  });

  it('stops a user from calling the admin endpoint', async () => {
    const { token } = await createUser();
    const ticket = await createTicket(token);

    const res = await api()
      .patch(`/api/v1/tickets/${ticket._id}/manage`)
      .set(auth(token))
      .send({ status: 'resolved' });

    expect(res.status).toBe(403);
  });
});

describe('Tickets - admin', () => {
  it('sees tickets from every user', async () => {
    const admin = await createAdmin();
    const a = await createUser();
    const b = await createUser();
    await createTicket(a.token);
    await createTicket(b.token);

    const res = await api().get('/api/v1/tickets').set(auth(admin.token));
    expect(res.body.data).toHaveLength(2);
  });

  it('filters by status and priority', async () => {
    const admin = await createAdmin();
    const { token } = await createUser();
    const urgent = await createTicket(token, { priority: 'urgent', title: 'Server is down now' });
    await createTicket(token, { priority: 'low', title: 'Typo on the about page' });

    await api()
      .patch(`/api/v1/tickets/${urgent._id}/manage`)
      .set(auth(admin.token))
      .send({ status: 'in_progress' });

    const res = await api()
      .get('/api/v1/tickets?status=in_progress&priority=urgent')
      .set(auth(admin.token));

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]._id).toBe(urgent._id);
  });

  it('rejects unknown filter values', async () => {
    const admin = await createAdmin();
    const res = await api().get('/api/v1/tickets?status=done').set(auth(admin.token));
    expect(res.status).toBe(400);
  });

  it('searches, sorts by priority and paginates', async () => {
    const admin = await createAdmin();
    const { token } = await createUser();
    await createTicket(token, { title: 'VPN keeps dropping', priority: 'low' });
    await createTicket(token, { title: 'VPN will not connect', priority: 'urgent' });
    await createTicket(token, { title: 'VPN is slow at home', priority: 'high' });
    await createTicket(token, { title: 'Email signature broken', priority: 'medium' });

    const res = await api()
      .get('/api/v1/tickets?search=vpn&sort=-priority&limit=2&page=1')
      .set(auth(admin.token));

    expect(res.body.pagination).toMatchObject({ total: 3, totalPages: 2, page: 1 });
    expect(res.body.data.map((t) => t.priority)).toEqual(['urgent', 'high']);
  });

  it('updates status and priority, and records resolution time', async () => {
    const admin = await createAdmin();
    const { token } = await createUser();
    const ticket = await createTicket(token);

    const res = await api()
      .patch(`/api/v1/tickets/${ticket._id}/manage`)
      .set(auth(admin.token))
      .send({ status: 'resolved', priority: 'high' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('resolved');
    expect(res.body.data.priority).toBe('high');
    expect(res.body.data.resolvedAt).toBeTruthy();
  });

  it('assigns a ticket to an admin but not to a normal user', async () => {
    const admin = await createAdmin();
    const { token, user } = await createUser();
    const ticket = await createTicket(token);

    const ok = await api()
      .patch(`/api/v1/tickets/${ticket._id}/manage`)
      .set(auth(admin.token))
      .send({ assignedTo: String(admin.user._id) });
    expect(ok.status).toBe(200);
    expect(ok.body.data.assignedTo.name).toBe(admin.user.name);

    const bad = await api()
      .patch(`/api/v1/tickets/${ticket._id}/manage`)
      .set(auth(admin.token))
      .send({ assignedTo: String(user._id) });
    expect(bad.status).toBe(400);
  });

  it('can delete any ticket', async () => {
    const admin = await createAdmin();
    const { token } = await createUser();
    const ticket = await createTicket(token);

    await api()
      .patch(`/api/v1/tickets/${ticket._id}/manage`)
      .set(auth(admin.token))
      .send({ status: 'closed' });

    const res = await api().delete(`/api/v1/tickets/${ticket._id}`).set(auth(admin.token));
    expect(res.status).toBe(204);
  });

  it('returns ticket statistics', async () => {
    const admin = await createAdmin();
    const { token } = await createUser();
    await createTicket(token, { priority: 'high' });
    await createTicket(token, { priority: 'high' });
    const third = await createTicket(token, { priority: 'low' });
    await api()
      .patch(`/api/v1/tickets/${third._id}/manage`)
      .set(auth(admin.token))
      .send({ status: 'resolved' });

    const res = await api().get('/api/v1/tickets/stats').set(auth(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(3);
    expect(res.body.data.byStatus).toMatchObject({ open: 2, resolved: 1 });
    expect(res.body.data.byPriority).toMatchObject({ high: 2, low: 1 });
    expect(res.body.data.avgResolutionHours).not.toBeNull();
  });
});
