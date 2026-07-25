import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { notesRouter } from './routes/notes.js';
import { tagsRouter } from './routes/tags.js';
import { attachUser } from './middleware/auth.js';
import { notFound, errorHandler } from './middleware/error.js';

/** Brute-force protection for the credential endpoints only. */
const createAuthLimiter = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } },
  });

/**
 * Builds the Express app. Exported without listening so tests can drive it
 * directly with Supertest — `index.js` is the only place a port is bound.
 *
 * @param {object} [options]
 * @param {boolean} [options.rateLimit] force the auth limiter on or off;
 *   defaults to off under test so suites can log in repeatedly.
 */
export function createApp({ rateLimit: enableRateLimit = config.env !== 'test' } = {}) {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser(config.sessionSecret));

  // Every request learns who it is; individual routes decide if that matters.
  app.use(attachUser);

  // Scoped to the auth path prefix. Mounting it alongside the router on '/api'
  // would throttle every API call, not just credential attempts.
  if (enableRateLimit) {
    app.use('/api/auth', createAuthLimiter());
  }

  app.use('/api', healthRouter);
  app.use('/api', authRouter);
  app.use('/api', notesRouter);
  app.use('/api', tagsRouter);

  // Route slices land here: categories.

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
