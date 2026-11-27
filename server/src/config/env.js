require('dotenv').config({ quiet: true });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean),
};

if (env.nodeEnv === 'production') {
  const sampleSecrets = ['change-me', 'dev-only-secret', 'please-change-this-secret'];
  if (!env.jwtSecret?.trim() || sampleSecrets.includes(env.jwtSecret.trim())) {
    throw new Error('JWT_SECRET must be set to a non-default value in production');
  }
  if (!env.databaseUrl) {
    throw new Error('DATABASE_URL must be set in production');
  }
  const database = URL.parse(env.databaseUrl);
  if (!database || !['postgres:', 'postgresql:'].includes(database.protocol)) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection string');
  }
  if (database.username === 'helpdesk' && database.password === 'helpdesk') {
    throw new Error('DATABASE_URL must use non-default credentials in production');
  }
}

env.jwtSecret ||= 'dev-only-secret';

module.exports = env;
