import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { attachUser } from './middleware/auth.js';
import { notFound, errorHandler } from './middleware/error.js';

/**
 * Brute-force protection on the credential endpoints. Disabled under test so
 * suites can exercise repeated logins without tripping the limiter.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.env === 'test',
  message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } },
});

/**
 * Builds the Express app. Exported without listening so tests can drive it
 * directly with Supertest — `index.js` is the only place a port is bound.
 */
export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser(config.sessionSecret));

  // Every request learns who it is; individual routes decide if that matters.
  app.use(attachUser);

  app.use('/api', healthRouter);
  app.use('/api', authLimiter, authRouter);

  // Route slices land here: notes, tags, categories.

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
