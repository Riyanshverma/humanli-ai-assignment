const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const db = require('../src/config/db');
const { runMigrations } = require('../scripts/migrate');
const { registerEventHandlers, eventBus } = require('../src/events');

const schema = 'helpdesk_test_' + randomUUID().replaceAll('-', '');
let admin;
let created = false;
let ready = false;

beforeAll(async () => {
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!testUrl) throw new Error('Set TEST_DATABASE_URL to a PostgreSQL test database before running tests');

  admin = new Pool({ connectionString: testUrl, connectionTimeoutMillis: 5000 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  created = true;

  const url = new URL(testUrl);
  url.searchParams.set('options', '-c search_path=' + schema);
  db.connectDB(url.toString());
  const { rows: [active] } = await db.query('SELECT current_schema() AS name');
  if (active.name !== schema) throw new Error('Test connection did not select the isolated schema');

  await runMigrations();
  registerEventHandlers();
  ready = true;
});

afterEach(async () => {
  if (!ready) return;
  await eventBus.idle();
  await db.query(`
    TRUNCATE ${schema}.notifications, ${schema}.activity_logs, ${schema}.comments,
             ${schema}.tickets, ${schema}.users RESTART IDENTITY
  `);
});

afterAll(async () => {
  await db.closeDB();
  if (!admin) return;
  try {
    if (created) await admin.query(`DROP SCHEMA ${schema} CASCADE`);
  } finally {
    await admin.end();
  }
});
