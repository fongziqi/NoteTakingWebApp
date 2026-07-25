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
