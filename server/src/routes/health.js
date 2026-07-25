import { Router } from 'express';
import { getDb } from '../db/connection.js';

export const healthRouter = Router();

/**
 * Liveness + database reachability. Deliberately unauthenticated.
 */
healthRouter.get('/health', async (req, res) => {
  const db = await getDb();
  const { ok } = await db.get('SELECT 1 AS ok');

  res.json({
    status: 'ok',
    database: ok === 1 ? 'reachable' : 'unreachable',
    uptime: Math.floor(process.uptime()),
  });
});
