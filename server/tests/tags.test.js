import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closeDb, getDb } from '../src/db/connection.js';
import { migrateDefault } from '../src/db/migrate.js';

const app = createApp();

let alice;
let bob;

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
    ['get', '/api/tags'],
    ['post', '/api/tags'],
    ['delete', '/api/tags/1'],
  ])('rejects anonymous %s %s with 401', async (method, path) => {
    const response = await request(app)[method](path).send({});

    expect(response.status).toBe(401);
  });
});

describe('POST /api/tags', () => {
  it('creates a tag', async () => {
    const response = await alice.post('/api/tags').send({ name: `solo-${Date.now()}` });

    expect(response.status).toBe(201);
    expect(response.body.tag.noteCount).toBe(0);
    expect(response.headers.location).toMatch(/^\/api\/tags\/\d+$/);
  });

  it('normalises casing and whitespace', async () => {
    const response = await alice.post('/api/tags').send({ name: '  Deep Work  ' });

    expect(response.body.tag.name).toBe('deep-work');
  });

  it('rejects a duplicate, including one differing only by case', async () => {
    const name = `dupe-${Date.now()}`;
    await alice.post('/api/tags').send({ name });

    const response = await alice.post('/api/tags').send({ name: name.toUpperCase() });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });

  it('lets a different user hold the same tag name', async () => {
    const name = `shared-${Date.now()}`;
    await alice.post('/api/tags').send({ name });

    const response = await bob.post('/api/tags').send({ name });

    expect(response.status).toBe(201);
  });

  it('rejects an empty name with 422', async () => {
    const response = await alice.post('/api/tags').send({ name: '   ' });

    expect(response.status).toBe(422);
    expect(response.body.error.details).toHaveProperty('name');
  });

  it('rejects a leading # with 422', async () => {
    const response = await alice.post('/api/tags').send({ name: '#philosophy' });

    expect(response.status).toBe(422);
  });
});

describe('GET /api/tags', () => {
  it('returns tags with the count of unarchived notes carrying them', async () => {
    const name = `counted-${Date.now()}`;
    await createNote(alice, { title: 'One', tags: [name] });
    await createNote(alice, { title: 'Two', tags: [name] });

    const { body } = await alice.get('/api/tags');
    const tag = body.data.find((candidate) => candidate.name === name);

    expect(tag.noteCount).toBe(2);
  });

  it('excludes archived notes from the count', async () => {
    const name = `arch-${Date.now()}`;
    const note = await createNote(alice, { title: 'Will archive', tags: [name] });
    await alice.patch(`/api/notes/${note.body.note.id}`).send({ archived: true });

    const { body } = await alice.get('/api/tags');
    const tag = body.data.find((candidate) => candidate.name === name);

    expect(tag.noteCount).toBe(0);
  });

  it("never returns another user's tags", async () => {
    const name = `alice-only-${Date.now()}`;
    await alice.post('/api/tags').send({ name });

    const { body } = await bob.get('/api/tags');

    expect(body.data.some((tag) => tag.name === name)).toBe(false);
  });

  it('sorts alphabetically', async () => {
    const { body } = await alice.get('/api/tags');
    const names = body.data.map((tag) => tag.name);

    expect(names).toEqual([...names].sort());
  });
});

describe('DELETE /api/tags/:id', () => {
  it('removes the tag and detaches it from notes', async () => {
    const name = `detach-${Date.now()}`;
    const note = await createNote(alice, { title: 'Tagged', tags: [name] });
    const { body: tagList } = await alice.get('/api/tags');
    const tag = tagList.data.find((candidate) => candidate.name === name);

    const response = await alice.delete(`/api/tags/${tag.id}`);
    expect(response.status).toBe(204);

    const after = await alice.get(`/api/notes/${note.body.note.id}`);
    expect(after.body.note.tags).not.toContain(name);
  });

  it("reports another user's tag as 404", async () => {
    const name = `guarded-${Date.now()}`;
    await alice.post('/api/tags').send({ name });
    const { body } = await alice.get('/api/tags');
    const tag = body.data.find((candidate) => candidate.name === name);

    const response = await bob.delete(`/api/tags/${tag.id}`);

    expect(response.status).toBe(404);
  });
});

describe('tags on notes', () => {
  it('attaches tags when creating a note, creating them implicitly', async () => {
    const response = await createNote(alice, { title: 'Tagged', tags: ['Philosophy', 'writing'] });

    expect(response.status).toBe(201);
    expect(response.body.note.tags).toEqual(['philosophy', 'writing']);
  });

  it('replaces the whole set on PATCH', async () => {
    const note = await createNote(alice, { title: 'Retag', tags: ['one', 'two'] });

    const response = await alice
      .patch(`/api/notes/${note.body.note.id}`)
      .send({ tags: ['three'] });

    expect(response.body.note.tags).toEqual(['three']);
  });

  it('clears tags when sent an empty array', async () => {
    const note = await createNote(alice, { title: 'Clear', tags: ['temporary'] });

    const response = await alice.patch(`/api/notes/${note.body.note.id}`).send({ tags: [] });

    expect(response.body.note.tags).toEqual([]);
  });

  it('deduplicates names that normalise to the same tag', async () => {
    const response = await createNote(alice, { title: 'Dupes', tags: ['Deep Work', 'deep-work'] });

    expect(response.body.note.tags).toEqual(['deep-work']);
  });

  it('leaves other fields untouched when only tags change', async () => {
    const note = await createNote(alice, { title: 'Keep title', body: 'Keep body' });

    const response = await alice
      .patch(`/api/notes/${note.body.note.id}`)
      .send({ tags: ['added'] });

    expect(response.body.note).toMatchObject({ title: 'Keep title', body: 'Keep body' });
  });

  it('includes tags on every note in a listing', async () => {
    await createNote(alice, { title: 'Listed', tags: ['listed'] });

    const { body } = await alice.get('/api/notes');

    expect(body.data.every((note) => Array.isArray(note.tags))).toBe(true);
  });

  it('rejects more than 20 tags with 422', async () => {
    const tags = Array.from({ length: 21 }, (_, i) => `tag-${i}`);

    const response = await createNote(alice, { title: 'Too many', tags });

    expect(response.status).toBe(422);
  });

  it('removes join rows when the note is deleted', async () => {
    const note = await createNote(alice, { title: 'Doomed', tags: ['doomed-tag'] });
    const db = await getDb();

    await alice.delete(`/api/notes/${note.body.note.id}`);

    const rows = await db.all('SELECT * FROM note_tags WHERE note_id = ?', note.body.note.id);
    expect(rows).toEqual([]);
  });
});

describe('GET /api/notes?tag=', () => {
  it('returns only notes carrying that tag', async () => {
    const name = `filter-${Date.now()}`;
    const tagged = await createNote(alice, { title: 'Has tag', tags: [name] });
    await createNote(alice, { title: 'No tag' });

    const { body } = await alice.get(`/api/notes?tag=${name}`);

    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe(tagged.body.note.id);
    expect(body.meta.total).toBe(1);
  });

  it('matches case-insensitively', async () => {
    const name = `case-${Date.now()}`;
    await createNote(alice, { title: 'Cased', tags: [name] });

    const { body } = await alice.get(`/api/notes?tag=${name.toUpperCase()}`);

    expect(body.data).toHaveLength(1);
  });

  it('combines with the view filter', async () => {
    const name = `combo-${Date.now()}`;
    const note = await createNote(alice, { title: 'Archived and tagged', tags: [name] });
    await alice.patch(`/api/notes/${note.body.note.id}`).send({ archived: true });

    const active = await alice.get(`/api/notes?tag=${name}`);
    const archived = await alice.get(`/api/notes?tag=${name}&view=archived`);

    expect(active.body.data).toHaveLength(0);
    expect(archived.body.data).toHaveLength(1);
  });

  it("never returns another user's notes for a shared tag name", async () => {
    const name = `both-${Date.now()}`;
    await createNote(alice, { title: 'Alice note', tags: [name] });
    await createNote(bob, { title: 'Bob note', tags: [name] });

    const { body } = await bob.get(`/api/notes?tag=${name}`);

    expect(body.data).toHaveLength(1);
    expect(body.data[0].title).toBe('Bob note');
  });
});
