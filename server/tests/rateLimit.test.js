import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closeDb } from '../src/db/connection.js';
import { migrateDefault } from '../src/db/migrate.js';

// Rate limiting is off by default under test; forced on here so the scoping
// of the limiter is actually exercised.
const app = createApp({ rateLimit: true });

const LIMIT = 20;

let agent;

beforeAll(async () => {
  await migrateDefault();
  agent = request.agent(app);
  await agent.post('/api/auth/register').send({
    email: `limiter${Date.now()}@example.com`,
    password: 'correct horse battery',
    displayName: 'Limiter Test',
  });
});

afterAll(async () => {
  await closeDb();
});

describe('auth rate limiting', () => {
  it('throttles repeated credential attempts', async () => {
    const attempts = [];
    for (let i = 0; i < LIMIT + 5; i += 1) {
      // Sequential: the limiter counts requests, so ordering must be stable.
      attempts.push(
        (await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'nope' }))
          .status,
      );
    }

    expect(attempts).toContain(429);
  });

  it('never throttles the notes API', async () => {
    // The limiter previously sat on '/api' and counted every request, so
    // ordinary browsing hit 429 after 20 calls. It must be auth-scoped.
    const statuses = [];
    for (let i = 0; i < LIMIT + 10; i += 1) {
      statuses.push((await agent.get('/api/notes')).status);
    }

    expect(statuses.every((status) => status === 200)).toBe(true);
    expect(statuses).not.toContain(429);
  });

  it('never throttles the health endpoint', async () => {
    const statuses = [];
    for (let i = 0; i < LIMIT + 5; i += 1) {
      statuses.push((await request(app).get('/api/health')).status);
    }

    expect(statuses).not.toContain(429);
  });
});
