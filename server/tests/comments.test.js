const { api, createUser, createAdmin, auth, createTicket } = require('./helpers');

describe('Comments', () => {
  it('lets the owner and an admin comment, in order', async () => {
    const owner = await createUser();
    const admin = await createAdmin();
    const ticket = await createTicket(owner.token);

    await api()
      .post(`/api/v1/tickets/${ticket._id}/comments`)
      .set(auth(owner.token))
      .send({ body: 'Any update on this?' });
    await api()
      .post(`/api/v1/tickets/${ticket._id}/comments`)
      .set(auth(admin.token))
      .send({ body: 'Looking into it now.' });

    const res = await api().get(`/api/v1/tickets/${ticket._id}/comments`).set(auth(owner.token));

    expect(res.status).toBe(200);
    expect(res.body.data.map((c) => c.body)).toEqual(['Any update on this?', 'Looking into it now.']);
    expect(res.body.data[1].author.role).toBe('admin');

    const updated = await api().get(`/api/v1/tickets/${ticket._id}`).set(auth(owner.token));
    expect(updated.body.data.commentCount).toBe(2);
  });

  it('does not let a user comment on someone else\'s ticket', async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const ticket = await createTicket(owner.token);

    const res = await api()
      .post(`/api/v1/tickets/${ticket._id}/comments`)
      .set(auth(stranger.token))
      .send({ body: 'Hello' });

    expect(res.status).toBe(404);
  });

  it('rejects empty comments', async () => {
    const owner = await createUser();
    const ticket = await createTicket(owner.token);

    const res = await api()
      .post(`/api/v1/tickets/${ticket._id}/comments`)
      .set(auth(owner.token))
      .send({ body: '   ' });

    expect(res.status).toBe(400);
  });

  it('stops the owner commenting on a closed ticket', async () => {
    const owner = await createUser();
    const admin = await createAdmin();
    const ticket = await createTicket(owner.token);
    await api()
      .patch(`/api/v1/tickets/${ticket._id}/manage`)
      .set(auth(admin.token))
      .send({ status: 'closed' });

    const res = await api()
      .post(`/api/v1/tickets/${ticket._id}/comments`)
      .set(auth(owner.token))
      .send({ body: 'Wait, it is broken again' });

    expect(res.status).toBe(409);
  });
});
