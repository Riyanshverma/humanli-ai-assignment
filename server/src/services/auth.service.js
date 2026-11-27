const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');

const userColumns = 'id AS "_id", name, email, role, created_at AS "createdAt", updated_at AS "updatedAt"';

function signToken(user) {
  return jwt.sign({ sub: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

async function insertUser({ name, email, password, role = ROLES.USER }, client = db) {
  const passwordHash = await bcrypt.hash(password, 10);
  const { rows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, lower($2), $3, $4)
     ON CONFLICT (lower(email)) DO NOTHING
     RETURNING ${userColumns}`,
    [name, email, passwordHash, role]
  );
  return rows[0];
}

async function findUserByEmail(email, client = db) {
  const { rows } = await client.query(
    `SELECT ${userColumns} FROM users WHERE lower(email) = lower($1)`,
    [email]
  );
  return rows[0];
}

async function findUserById(id) {
  const { rows } = await db.query(`SELECT ${userColumns} FROM users WHERE id = $1`, [id]);
  return rows[0];
}

async function register({ name, email, password }) {
  const user = await insertUser({ name, email, password });
  if (!user) throw ApiError.conflict('An account with this email already exists');
  return { user, token: signToken(user) };
}

async function login({ email, password }) {
  const { rows } = await db.query(
    `SELECT ${userColumns}, password_hash FROM users WHERE lower(email) = lower($1)`,
    [email]
  );
  if (!rows[0]) throw ApiError.unauthorized('Invalid email or password');
  const { password_hash: passwordHash, ...user } = rows[0];
  if (!(await bcrypt.compare(password, passwordHash))) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  return { user, token: signToken(user) };
}

module.exports = { register, login, signToken, insertUser, findUserByEmail, findUserById };
