import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closeDb } from '../src/db/connection.js';

const app = createApp();

afterAll(async () => {
  await closeDb();
});

describe('GET /api/health', () => {
  it('reports the service and database as healthy', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'ok',
      database: 'reachable',
    });
    expect(typeof response.body.uptime).toBe('number');
  });
});

describe('unmatched routes', () => {
  it('returns a 404 in the shared error shape', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error).toMatchObject({ code: 'NOT_FOUND' });
    expect(typeof response.body.error.message).toBe('string');
  });
});

describe('malformed request bodies', () => {
  it('returns a 400 in the shared error shape for unparsable JSON, not a 500', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "a@b.co", bad json');

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({ code: 'BAD_REQUEST' });
    expect(typeof response.body.error.message).toBe('string');
  });

  it('returns a 413 in the shared error shape for a body over the limit', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send({ email: 'a@b.co', password: 'x'.repeat(2 * 1024 * 1024) });

    expect(response.status).toBe(413);
    expect(response.body.error).toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });
  });
});
