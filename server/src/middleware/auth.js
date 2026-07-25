import { getDb } from '../db/connection.js';
import { resolveSession } from '../services/authService.js';
import { ApiError } from '../lib/ApiError.js';
import { isProduction } from '../config.js';

export const SESSION_COOKIE = 'noted_session';

const cookieOptions = (expiresAt) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: isProduction,
  signed: true,
  path: '/',
  expires: new Date(expiresAt),
});

export function setSessionCookie(res, session) {
  res.cookie(SESSION_COOKIE, session.id, cookieOptions(session.expiresAt));
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: isProduction, path: '/' });
}

/**
 * Attaches `req.user` when a valid session cookie is present, and leaves it
 * null otherwise. Never rejects — use `requireAuth` to enforce.
 */
export async function attachUser(req, res, next) {
  const db = await getDb();
  req.user = await resolveSession(db, req.signedCookies?.[SESSION_COOKIE]);
  next();
}

/** Rejects anonymous requests with a 401. */
export function requireAuth(req, res, next) {
  if (!req.user) {
    return next(ApiError.unauthorized());
  }
  next();
}
