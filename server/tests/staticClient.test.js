import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closeDb } from '../src/db/connection.js';

let dir;
let app;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'noted-dist-'));
  await writeFile(join(dir, 'index.html'), '<!doctype html><title>Noted app shell</title>');
  await writeFile(join(dir, 'app.js'), 'console.log("built asset");');

  app = createApp({ serveClient: true, clientDistPath: dir });
});

afterAll(async () => {
  await closeDb();
  await rm(dir, { recursive: true, force: true });
});

describe('single-process client serving', () => {
  it('serves a real built asset directly', async () => {
    const response = await request(app).get('/app.js');

    expect(response.status).toBe(200);
    expect(response.text).toContain('built asset');
  });

  it('falls back to index.html for a client-side route', async () => {
    const response = await request(app).get('/notes/42');

    expect(response.status).toBe(200);
    expect(response.text).toContain('Noted app shell');
  });

  it('still returns the JSON 404 shape for an unmatched /api route', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error).toMatchObject({ code: 'NOT_FOUND' });
  });

  it('does not shadow real /api routes', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });
});

describe('single-process client serving, disabled', () => {
  it('is off by default under test even with a real dist path', async () => {
    const offApp = createApp({ clientDistPath: dir });

    const response = await request(offApp).get('/notes/42');

    expect(response.status).toBe(404);
    expect(response.body.error).toMatchObject({ code: 'NOT_FOUND' });
  });
});
