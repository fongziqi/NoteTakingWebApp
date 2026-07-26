import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { dirname, isAbsolute, resolve } from 'node:path';

/** The server package root — src/config.js is two levels down from it. */
export const SERVER_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Every environment-derived value the server needs, resolved once.
 * Nothing else in the codebase reads `process.env` directly.
 */
const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

/**
 * Anchors a relative database path to the server package rather than the
 * current working directory, so `npm start`, `npm run dev` from the repo root,
 * and a Docker entrypoint all reach the same file. `:memory:` and absolute
 * paths (used by tests) pass through untouched.
 */
const resolveDbPath = (value) => {
  if (value === ':memory:' || isAbsolute(value)) return value;
  return resolve(SERVER_ROOT, value);
};

/** Same anchoring as resolveDbPath, for the built client's static output. */
const resolvePath = (value) => (isAbsolute(value) ? value : resolve(SERVER_ROOT, value));

export const config = {
  env: process.env.NODE_ENV ?? 'development',
  port: toInt(process.env.PORT, 3000),
  databasePath: resolveDbPath(process.env.DATABASE_PATH ?? './data/noted.db'),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  sessionSecret: process.env.SESSION_SECRET ?? 'dev-only-insecure-secret',
  sessionTtlDays: toInt(process.env.SESSION_TTL_DAYS, 30),
  // Where the built Vue app lives — served directly when present (see app.js),
  // so a single Node process can serve both the API and the client. Points at
  // the monorepo sibling package by default; overridable for a Docker layout
  // that copies the built client somewhere else inside the image.
  clientDistPath: resolvePath(process.env.CLIENT_DIST_PATH ?? '../client/dist'),
};

export const isProduction = config.env === 'production';
