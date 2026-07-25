import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

/**
 * Runs before any application module is imported, so `config.js` picks these up.
 * Vitest isolates test files per worker, giving each suite its own database file.
 */
process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = join(tmpdir(), `noted-test-${randomUUID()}.db`);
process.env.SESSION_SECRET = 'test-secret';
