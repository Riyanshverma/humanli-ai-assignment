const { api, createUser, auth } = require('./helpers');

describe('Auth', () => {
  const valid = { name: 'Riya Sharma', email: 'riya@example.com', password: 'secret123' };

  it('registers a new user and returns a token', async () => {
    const res = await api().post('/api/v1/auth/register').send(valid);

    expect(res.status).toBe(201);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user).toMatchObject({ email: 'riya@example.com', role: 'user' });
    expect(res.body.data.user.password).toBeUndefined();
  });

  it('ignores a role sent during registration', async () => {
    const res = await api()
      .post('/api/v1/auth/register')
      .send({ ...valid, role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('user');
  });

  it('rejects a duplicate email', async () => {
    await api().post('/api/v1/auth/register').send(valid);
    const res = await api().post('/api/v1/auth/register').send(valid);

    expect(res.status).toBe(409);
  });

  it('validates the payload', async () => {
    const res = await api()
      .post('/api/v1/auth/register')
      .send({ name: 'R', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('logs in with correct credentials', async () => {
    await api().post('/api/v1/auth/register').send(valid);
    const res = await api()
      .post('/api/v1/auth/login')
      .send({ email: 'RIYA@example.com', password: valid.password });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
  });

  it('gives the same error for wrong password and unknown email', async () => {
    await api().post('/api/v1/auth/register').send(valid);

    const wrongPassword = await api()
      .post('/api/v1/auth/login')
      .send({ email: valid.email, password: 'wrongpass1' });
    const unknownEmail = await api()
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrongpass1' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });

  it('returns the current user for a valid token', async () => {
    const { token, user } = await createUser();
    const res = await api().get('/api/v1/auth/me').set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(user.email);
  });

  it('rejects requests without a valid token', async () => {
    const missing = await api().get('/api/v1/auth/me');
    const garbage = await api().get('/api/v1/auth/me').set(auth('not.a.token'));

    expect(missing.status).toBe(401);
    expect(garbage.status).toBe(401);
  });
});
