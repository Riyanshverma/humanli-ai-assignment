const { Pool } = require('pg');
const env = require('./env');

let pool;

function connectDB(connectionString = env.databaseUrl) {
  if (!connectionString) throw new Error('DATABASE_URL must be set');
  if (pool) throw new Error('Database pool is already open');

  pool = new Pool({ connectionString, connectionTimeoutMillis: 5000, enableChannelBinding: true });
  pool.on('error', (err) => console.error('Idle database connection failed:', err.message));
}

function query(sql, params) {
  return pool.query(sql, params);
}

async function transaction(work) {
  const client = await pool.connect();
  let rollbackError;
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (error) {
      rollbackError = error;
    }
    throw err;
  } finally {
    client.release(rollbackError);
  }
}

async function closeDB() {
  if (pool) {
    const activePool = pool;
    pool = undefined;
    await activePool.end();
  }
}

module.exports = { connectDB, query, transaction, closeDB };
