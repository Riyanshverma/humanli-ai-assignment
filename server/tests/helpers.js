const request = require('supertest');
const app = require('../src/app');
const { insertUser, signToken } = require('../src/services/auth.service');

const api = () => request(app);

let counter = 0;

async function createUser(overrides = {}) {
  counter += 1;
  const user = await insertUser({
    name: `Test User ${counter}`,
    email: `user${counter}@example.com`,
    password: 'Password1',
    role: 'user',
    ...overrides,
  });
  return { user, token: signToken(user) };
}

const createAdmin = (overrides = {}) =>
  createUser({ name: `Admin ${counter + 1}`, role: 'admin', ...overrides });

const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function createTicket(token, overrides = {}) {
  const res = await api()
    .post('/api/v1/tickets')
    .set(auth(token))
    .send({
      title: 'Printer is not working',
      description: 'The office printer shows a paper jam error all the time.',
      category: 'technical',
      priority: 'medium',
      ...overrides,
    });
  return res.body.data;
}

module.exports = { api, createUser, createAdmin, auth, createTicket };
