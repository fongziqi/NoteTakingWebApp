import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closeDb } from '../src/db/connection.js';
import { migrateDefault } from '../src/db/migrate.js';
import { NOTE_GRADIENTS } from '../src/lib/noteGradients.js';

const app = createApp();

let alice;
let bob;

/** Registers a user and returns an agent carrying their session cookie. */
async function signUp() {
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({
    email: `u${Date.now()}${Math.random()}@example.com`,
    password: 'correct horse battery',
    displayName: 'Test Person',
  });
  return agent;
}

const createNote = (agent, body = {}) => agent.post('/api/notes').send(body);

beforeAll(async () => {
  await migrateDefault();
  alice = await signUp();
  bob = await signUp();
});

afterAll(async () => {
  await closeDb();
});

describe('authentication', () => {
  it.each([
    ['get', '/api/notes'],
    ['post', '/api/notes'],
    ['get', '/api/notes/1'],
    ['patch', '/api/notes/1'],
    ['delete', '/api/notes/1'],
  ])('rejects anonymous %s %s with 401', async (method, path) => {
    const response = await request(app)[method](path).send({});

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('POST /api/notes', () => {
  it('creates a note and returns it with a Location header', async () => {
    const response = await createNote(alice, { title: 'On attention', body: 'Writing is thinking.' });

    expect(response.status).toBe(201);
    expect(response.body.note).toMatchObject({
      title: 'On attention',
      body: 'Writing is thinking.',
      starred: false,
      archived: false,
    });
    expect(response.headers.location).toBe(`/api/notes/${response.body.note.id}`);
  });

  it('assigns a gradient from the fixed palette', async () => {
    const { body } = await createNote(alice, { title: 'Coloured' });
    const pairs = NOTE_GRADIENTS.map(({ from, to }) => `${from}${to}`);

    expect(pairs).toContain(`${body.note.colorFrom}${body.note.colorTo}`);
  });

  it('defaults title and body to empty strings', async () => {
    const { body } = await createNote(alice);

    expect(body.note.title).toBe('');
    expect(body.note.body).toBe('');
  });

  it('returns booleans, not the database integers', async () => {
    const { body } = await createNote(alice);

    expect(body.note.starred).toBe(false);
    expect(body.note.archived).toBe(false);
  });

  it('rejects an over-long title with 422', async () => {
    const response = await createNote(alice, { title: 'x'.repeat(201) });

    expect(response.status).toBe(422);
    expect(response.body.error.details).toHaveProperty('title');
  });
});

describe('ownership', () => {
  it("reports another user's note as 404 on read, never 403", async () => {
    const { body } = await createNote(alice, { title: "Alice's private note" });

    const response = await bob.get(`/api/notes/${body.note.id}`);

    // 404 not 403: the API must not confirm the note exists.
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it("reports another user's note as 404 on patch", async () => {
    const { body } = await createNote(alice, { title: 'Mine' });

    const response = await bob.patch(`/api/notes/${body.note.id}`).send({ title: 'Hijacked' });

    expect(response.status).toBe(404);
  });

  it("reports another user's note as 404 on delete", async () => {
    const { body } = await createNote(alice, { title: 'Mine' });

    const response = await bob.delete(`/api/notes/${body.note.id}`);

    expect(response.status).toBe(404);
  });

  it('leaves the note untouched after a rejected patch', async () => {
    const { body } = await createNote(alice, { title: 'Original' });
    await bob.patch(`/api/notes/${body.note.id}`).send({ title: 'Hijacked' });

    const after = await alice.get(`/api/notes/${body.note.id}`);

    expect(after.body.note.title).toBe('Original');
  });

  it('never lists another user’s notes', async () => {
    await createNote(alice, { title: 'Alice only' });

    const { body } = await bob.get('/api/notes');

    expect(body.data.every((note) => note.title !== 'Alice only')).toBe(true);
  });
});

describe('PATCH /api/notes/:id', () => {
  it('updates only the fields provided', async () => {
    const { body } = await createNote(alice, { title: 'Keep me', body: 'Original body' });

    const response = await alice.patch(`/api/notes/${body.note.id}`).send({ starred: true });

    expect(response.status).toBe(200);
    expect(response.body.note).toMatchObject({
      title: 'Keep me',
      body: 'Original body',
      starred: true,
    });
  });

  it('bumps updated_at but preserves created_at', async () => {
    const { body } = await createNote(alice, { title: 'Timestamped' });
    await new Promise((resolve) => setTimeout(resolve, 5));

    const response = await alice.patch(`/api/notes/${body.note.id}`).send({ title: 'Edited' });

    expect(response.body.note.createdAt).toBe(body.note.createdAt);
    expect(response.body.note.updatedAt).toBeGreaterThan(body.note.updatedAt);
  });

  it('toggles archived', async () => {
    const { body } = await createNote(alice, { title: 'To archive' });

    const archived = await alice.patch(`/api/notes/${body.note.id}`).send({ archived: true });

    expect(archived.body.note.archived).toBe(true);
  });

  it('clears starred when archiving, so it stays cleared after unarchiving', async () => {
    const { body } = await createNote(alice, { title: 'Starred favorite' });
    await alice.patch(`/api/notes/${body.note.id}`).send({ starred: true });

    const archived = await alice.patch(`/api/notes/${body.note.id}`).send({ archived: true });
    expect(archived.body.note.starred).toBe(false);

    const unarchived = await alice.patch(`/api/notes/${body.note.id}`).send({ archived: false });
    expect(unarchived.body.note.starred).toBe(false);
  });

  it('rejects a non-boolean starred with 422', async () => {
    const { body } = await createNote(alice);

    const response = await alice.patch(`/api/notes/${body.note.id}`).send({ starred: 'yes' });

    expect(response.status).toBe(422);
    expect(response.body.error.details).toHaveProperty('starred');
  });

  it('ignores unknown fields rather than writing them', async () => {
    const { body } = await createNote(alice, { title: 'Safe' });

    const response = await alice
      .patch(`/api/notes/${body.note.id}`)
      .send({ userId: 9999, notARealField: 'nope' });

    expect(response.status).toBe(200);
    expect(response.body.note.colorFrom).toBe(body.note.colorFrom);
  });
});

describe('DELETE /api/notes/:id', () => {
  it('removes the note and then reports it missing', async () => {
    const { body } = await createNote(alice, { title: 'Temporary' });

    const response = await alice.delete(`/api/notes/${body.note.id}`);
    expect(response.status).toBe(204);

    const after = await alice.get(`/api/notes/${body.note.id}`);
    expect(after.status).toBe(404);
  });

  it('returns 404 for a note that never existed', async () => {
    const response = await alice.delete('/api/notes/999999');

    expect(response.status).toBe(404);
  });
});

describe('GET /api/notes', () => {
  it('returns the { data, meta } envelope', async () => {
    const response = await alice.get('/api/notes');

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.meta).toMatchObject({ limit: 50, offset: 0 });
    expect(typeof response.body.meta.total).toBe('number');
  });

  it('excludes archived notes from the default view', async () => {
    const { body } = await createNote(alice, { title: 'Archive me' });
    await alice.patch(`/api/notes/${body.note.id}`).send({ archived: true });

    const response = await alice.get('/api/notes');

    expect(response.body.data.some((note) => note.id === body.note.id)).toBe(false);
  });

  it('returns only archived notes for view=archived', async () => {
    const { body } = await createNote(alice, { title: 'Archived one' });
    await alice.patch(`/api/notes/${body.note.id}`).send({ archived: true });

    const response = await alice.get('/api/notes?view=archived');

    expect(response.body.data.every((note) => note.archived)).toBe(true);
    expect(response.body.data.some((note) => note.id === body.note.id)).toBe(true);
  });

  it('excludes archived notes from view=starred', async () => {
    const { body } = await createNote(alice, { title: 'Starred then archived' });
    await alice.patch(`/api/notes/${body.note.id}`).send({ starred: true, archived: true });

    const response = await alice.get('/api/notes?view=starred');

    expect(response.body.data.some((note) => note.id === body.note.id)).toBe(false);
  });

  it('sorts by most recently updated first', async () => {
    const first = await createNote(alice, { title: 'Older' });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await createNote(alice, { title: 'Newer' });

    const { body } = await alice.get('/api/notes');
    const ids = body.data.map((note) => note.id);

    expect(ids.indexOf(second.body.note.id)).toBeLessThan(ids.indexOf(first.body.note.id));
  });

  it('pins starred notes above more recently updated ones', async () => {
    const older = await createNote(alice, { title: 'Older, starred' });
    await alice.patch(`/api/notes/${older.body.note.id}`).send({ starred: true });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const newer = await createNote(alice, { title: 'Newer, unstarred' });

    const { body } = await alice.get('/api/notes');
    const ids = body.data.map((note) => note.id);

    expect(ids.indexOf(older.body.note.id)).toBeLessThan(ids.indexOf(newer.body.note.id));
  });

  it('honours limit and offset', async () => {
    const page = await alice.get('/api/notes?limit=2&offset=0');
    const next = await alice.get('/api/notes?limit=2&offset=2');

    expect(page.body.data).toHaveLength(2);
    expect(page.body.meta).toMatchObject({ limit: 2, offset: 0 });
    expect(next.body.data[0]?.id).not.toBe(page.body.data[0]?.id);
  });

  it('rejects an unknown view with 422', async () => {
    const response = await alice.get('/api/notes?view=nonsense');

    expect(response.status).toBe(422);
    expect(response.body.error.details).toHaveProperty('view');
  });

  it('rejects a limit above the maximum with 422', async () => {
    const response = await alice.get('/api/notes?limit=1000');

    expect(response.status).toBe(422);
  });
});
