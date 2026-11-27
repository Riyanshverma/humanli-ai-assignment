const fs = require('node:fs/promises');
const path = require('node:path');
const db = require('../src/config/db');

async function runMigrations() {
  const dir = path.join(__dirname, '..', 'migrations');
  const files = (await fs.readdir(dir)).filter((file) => /^\d+_.+\.sql$/.test(file)).sort();

  await db.transaction(async (client) => {
    // Serialize migration runners in the same database/schema, including the first run.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('helpdesk_migrations'), hashtext(current_schema()))");
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const { rows } = await client.query('SELECT version FROM schema_migrations');
    const applied = new Set(rows.map(({ version }) => version));

    for (const file of files) {
      const version = file.split('_')[0];
      if (applied.has(version)) continue;
      await client.query(await fs.readFile(path.join(dir, file), 'utf8'));
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [version]);
    }
  });
}

if (require.main === module) {
  (async () => {
    db.connectDB();
    await runMigrations();
    console.log('Database migrations are up to date');
  })().catch((err) => {
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  }).finally(db.closeDB);
}

module.exports = { runMigrations };
