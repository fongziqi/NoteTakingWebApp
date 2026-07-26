import { existsSync } from 'node:fs';
import { join } from 'node:path';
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
 * @param {boolean} [options.serveClient] force static client-serving on or
 *   off; defaults to on whenever a build is actually present, off under
 *   test regardless (a stray local dist/ must never change what Supertest
 *   sees).
 * @param {string} [options.clientDistPath] override where the built client
 *   is read from; defaults to config.clientDistPath.
 */
export function createApp({
  rateLimit: enableRateLimit = config.env !== 'test',
  clientDistPath = config.clientDistPath,
  serveClient = config.env !== 'test' && existsSync(clientDistPath),
} = {}) {
  const app = express();

  // Railway (like most PaaS hosts) sits the app behind its own reverse proxy,
  // which sets X-Forwarded-For to the real client IP. Express ignores that
  // header by default, and express-rate-limit refuses to key off it until
  // told to — rightly, since blindly trusting X-Forwarded-For without this
  // would let a client spoof the header to dodge rate limiting. `1` trusts
  // exactly one hop (Railway's edge), not the whole forwarded chain.
  app.set('trust proxy', 1);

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

  // Further route slices mount here.

  // Single-process deploy: static assets directly, and index.html for
  // anything else so the client-side router can handle the path. Unmatched
  // /api/* requests still fall through to the JSON 404 below either way,
  // since neither express.static nor the fallback route matches an /api path.
  if (serveClient) {
    app.use(express.static(clientDistPath));
    app.get(/^(?!\/api).*/, (req, res) => {
      res.sendFile(join(clientDistPath, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
