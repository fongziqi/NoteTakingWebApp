import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { getDb, closeDb } from '../src/db/connection.js';
import { migrateDefault } from '../src/db/migrate.js';

const app = createApp();

const credentials = {
  email: 'Eleanor@Example.com',
  password: 'correct horse battery',
  displayName: 'Eleanor Park',
};

beforeAll(async () => {
  await migrateDefault();
});

afterAll(async () => {
  await closeDb();
});

/** A fresh agent keeps its own cookie jar, so suites don't leak sessions. */
const anonymous = () => request.agent(app);

async function registerFresh(overrides = {}) {
  const agent = anonymous();
  const body = { ...credentials, email: `u${Date.now()}${Math.random()}@example.com`, ...overrides };
  const response = await agent.post('/api/auth/register').send(body);
  return { agent, response, body };
}

describe('POST /api/auth/register', () => {
  it('creates the account, returns the user, and sets a session cookie', async () => {
    const { response } = await registerFresh();

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ displayName: 'Eleanor Park' });
    expect(response.headers['set-cookie']?.join()).toContain('noted_session');
    expect(response.headers.location).toMatch(/^\/api\/users\/\d+$/);
  });

  it('never returns the password hash', async () => {
    const { response } = await registerFresh();

    expect(JSON.stringify(response.body)).not.toContain('$2b$');
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.body.user.password_hash).toBeUndefined();
  });

  it('normalises the email to lowercase', async () => {
    const email = `MiXeD${Date.now()}@Example.COM`;
    const { response } = await registerFresh({ email });

    expect(response.body.user.email).toBe(email.toLowerCase());
  });

  it('rejects a duplicate email with 409', async () => {
    const { body } = await registerFresh();
    const second = await anonymous().post('/api/auth/register').send(body);

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('CONFLICT');
  });

  it('rejects a duplicate email differing only by case', async () => {
    const { body } = await registerFresh();
    const second = await anonymous()
      .post('/api/auth/register')
      .send({ ...body, email: body.email.toUpperCase() });

    expect(second.status).toBe(409);
  });

  it('returns 422 with field details for a malformed email', async () => {
    const response = await anonymous()
      .post('/api/auth/register')
      .send({ ...credentials, email: 'not-an-email' });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
    expect(response.body.error.details).toHaveProperty('email');
  });

  it('returns 422 for a password under 8 characters', async () => {
    const response = await anonymous()
      .post('/api/auth/register')
      .send({ ...credentials, email: 'short@example.com', password: 'seven77' });

    expect(response.status).toBe(422);
    expect(response.body.error.details).toHaveProperty('password');
  });
});

describe('POST /api/auth/login', () => {
  it('accepts correct credentials and sets a session cookie', async () => {
    const { body } = await registerFresh();

    const response = await anonymous()
      .post('/api/auth/login')
      .send({ email: body.email, password: body.password });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(body.email.toLowerCase());
    expect(response.headers['set-cookie']?.join()).toContain('noted_session');
  });

  it('is case-insensitive on email', async () => {
    const { body } = await registerFresh();

    const response = await anonymous()
      .post('/api/auth/login')
      .send({ email: body.email.toUpperCase(), password: body.password });

    expect(response.status).toBe(200);
  });

  it('rejects a wrong password with 401', async () => {
    const { body } = await registerFresh();

    const response = await anonymous()
      .post('/api/auth/login')
      .send({ email: body.email, password: 'wrong password entirely' });

    expect(response.status).toBe(401);
  });

  it('gives an unknown email the same response as a wrong password', async () => {
    const { body } = await registerFresh();

    const wrongPassword = await anonymous()
      .post('/api/auth/login')
      .send({ email: body.email, password: 'wrong password entirely' });
    const unknownEmail = await anonymous()
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong password entirely' });

    // Identical status and message — the API must not reveal which emails exist.
    expect(unknownEmail.status).toBe(wrongPassword.status);
    expect(unknownEmail.body.error.message).toBe(wrongPassword.body.error.message);
  });
});

describe('GET /api/auth/me', () => {
  it('returns 401 when unauthenticated', async () => {
    const response = await anonymous().get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns the current user when the session cookie is present', async () => {
    const { agent, body } = await registerFresh();

    const response = await agent.get('/api/auth/me');

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(body.email.toLowerCase());
  });

  it('rejects a forged session cookie', async () => {
    const response = await anonymous()
      .get('/api/auth/me')
      .set('Cookie', 'noted_session=deadbeefdeadbeef');

    expect(response.status).toBe(401);
  });
});

describe('POST /api/auth/logout', () => {
  it('clears the session so the user is anonymous again', async () => {
    const { agent } = await registerFresh();

    await expect(agent.get('/api/auth/me').then((r) => r.status)).resolves.toBe(200);

    const logout = await agent.post('/api/auth/logout');
    expect(logout.status).toBe(204);

    const after = await agent.get('/api/auth/me');
    expect(after.status).toBe(401);
  });

  it('deletes the session row, not just the cookie', async () => {
    const { agent } = await registerFresh();
    const db = await getDb();

    const before = await db.get('SELECT COUNT(*) AS n FROM sessions');
    await agent.post('/api/auth/logout');
    const after = await db.get('SELECT COUNT(*) AS n FROM sessions');

    expect(after.n).toBe(before.n - 1);
  });

  it('is harmless when called without a session', async () => {
    const response = await anonymous().post('/api/auth/logout');

    expect(response.status).toBe(204);
  });
});
