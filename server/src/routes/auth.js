import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, setSessionCookie, clearSessionCookie, SESSION_COOKIE } from '../middleware/auth.js';
import {
  register,
  verifyCredentials,
  createSession,
  destroySession,
} from '../services/authService.js';

export const authRouter = Router();

// Registration is open; passwords must be at least 8 characters.
const registerSchema = z.object({
  email: z.string().trim().email('Must be a valid email address'),
  password: z.string().min(8, 'Must be at least 8 characters'),
  displayName: z.string().trim().min(1, 'Required').max(80, 'Must be 80 characters or fewer'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Must be a valid email address'),
  password: z.string().min(1, 'Required'),
});

authRouter.post('/auth/register', validate(registerSchema), async (req, res) => {
  const db = await getDb();
  const user = await register(db, req.body);
  const session = await createSession(db, user.id);

  setSessionCookie(res, session);
  res.status(201).location(`/api/users/${user.id}`).json({ user });
});

authRouter.post('/auth/login', validate(loginSchema), async (req, res) => {
  const db = await getDb();
  const user = await verifyCredentials(db, req.body);
  const session = await createSession(db, user.id);

  setSessionCookie(res, session);
  res.json({ user });
});

authRouter.post('/auth/logout', async (req, res) => {
  const sessionId = req.signedCookies?.[SESSION_COOKIE];
  if (sessionId) {
    const db = await getDb();
    await destroySession(db, sessionId);
  }

  clearSessionCookie(res);
  res.status(204).end();
});

authRouter.get('/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});
