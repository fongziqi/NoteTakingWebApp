import 'dotenv/config';

/**
 * Every environment-derived value the server needs, resolved once.
 * Nothing else in the codebase reads `process.env` directly.
 */
const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

export const config = {
  env: process.env.NODE_ENV ?? 'development',
  port: toInt(process.env.PORT, 3000),
  databasePath: process.env.DATABASE_PATH ?? './data/noted.db',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  sessionSecret: process.env.SESSION_SECRET ?? 'dev-only-insecure-secret',
  sessionTtlDays: toInt(process.env.SESSION_TTL_DAYS, 30),
};

export const isProduction = config.env === 'production';
