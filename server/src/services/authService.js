import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { ApiError } from '../lib/ApiError.js';
import { config } from '../config.js';

const BCRYPT_ROUNDS = 12;
const SESSION_TOKEN_BYTES = 32;

const ttlMs = () => config.sessionTtlDays * 24 * 60 * 60 * 1000;

/**
 * A real hash at the production cost, compared against when no user matched so
 * a failed lookup takes the same time as a wrong password. Computed once.
 */
let dummyHashPromise = null;
const dummyHash = () => (dummyHashPromise ??= bcrypt.hash('no-such-user', BCRYPT_ROUNDS));

/** Public shape of a user — never includes the password hash. */
const toPublicUser = (row) => ({
  id: row.id,
  email: row.email,
  displayName: row.display_name,
  createdAt: row.created_at,
});

export async function register(db, { email, password, displayName }) {
  const normalisedEmail = email.trim().toLowerCase();

  const existing = await db.get('SELECT id FROM users WHERE email = ?', normalisedEmail);
  if (existing) {
    throw ApiError.conflict('That email is already registered', { email: 'already registered' });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const now = Date.now();

  const result = await db.run(
    'INSERT INTO users (email, password_hash, display_name, created_at) VALUES (?, ?, ?, ?)',
    normalisedEmail,
    passwordHash,
    displayName.trim(),
    now,
  );

  return toPublicUser({
    id: result.lastID,
    email: normalisedEmail,
    display_name: displayName.trim(),
    created_at: now,
  });
}

/**
 * Verifies credentials. Wrong email and wrong password return the same error,
 * so the response never reveals which accounts exist.
 */
export async function verifyCredentials(db, { email, password }) {
  const normalisedEmail = email.trim().toLowerCase();
  const row = await db.get('SELECT * FROM users WHERE email = ?', normalisedEmail);

  // Always run a full-cost comparison so timing doesn't leak whether the email existed.
  const hash = row?.password_hash ?? (await dummyHash());
  const matches = await bcrypt.compare(password, hash);

  if (!row || !matches) {
    throw ApiError.unauthorized('Incorrect email or password');
  }

  return toPublicUser(row);
}

export async function createSession(db, userId) {
  const id = randomBytes(SESSION_TOKEN_BYTES).toString('hex');
  const now = Date.now();

  await db.run(
    'INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    id,
    userId,
    now + ttlMs(),
    now,
  );

  return { id, expiresAt: now + ttlMs() };
}

export async function destroySession(db, sessionId) {
  await db.run('DELETE FROM sessions WHERE id = ?', sessionId);
}

/**
 * Resolves a session token to its user, applying the sliding expiry.
 *
 * The refresh only writes once the session is past halfway through its life,
 * so ordinary reads don't each incur a database write.
 *
 * @returns {Promise<object|null>} the public user, or null if absent/expired
 */
export async function resolveSession(db, sessionId) {
  if (!sessionId) return null;

  const row = await db.get(
    `SELECT s.id AS session_id, s.expires_at, u.*
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.id = ?`,
    sessionId,
  );

  if (!row) return null;

  const now = Date.now();
  if (row.expires_at <= now) {
    await destroySession(db, sessionId);
    return null;
  }

  const fullTtl = ttlMs();
  if (row.expires_at - now < fullTtl / 2) {
    await db.run('UPDATE sessions SET expires_at = ? WHERE id = ?', now + fullTtl, sessionId);
  }

  return toPublicUser(row);
}

/** Housekeeping: drop sessions that have already lapsed. */
export async function purgeExpiredSessions(db) {
  const result = await db.run('DELETE FROM sessions WHERE expires_at <= ?', Date.now());
  return result.changes ?? 0;
}
