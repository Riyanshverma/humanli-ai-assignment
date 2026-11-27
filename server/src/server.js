const env = require('./config/env');
const db = require('./config/db');
const app = require('./app');
const { registerEventHandlers } = require('./events');

async function start() {
  db.connectDB();
  await db.query('SELECT 1');
  registerEventHandlers();

  app.listen(env.port, () => {
    console.log(`API listening on port ${env.port} (${env.nodeEnv})`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
