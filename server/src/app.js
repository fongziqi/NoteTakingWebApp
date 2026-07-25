import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { healthRouter } from './routes/health.js';
import { notFound, errorHandler } from './middleware/error.js';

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

  app.use('/api', healthRouter);

  // Route slices land here: auth, notes, tags, categories.

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
