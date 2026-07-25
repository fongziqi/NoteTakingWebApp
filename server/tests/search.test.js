import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closeDb } from '../src/db/connection.js';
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

describe('GET /api/notes?q=', () => {
  it('matches against the title', async () => {
    const marker = `Zebra${Date.now()}`;
    const matching = await createNote(alice, { title: `${marker} sighting`, body: 'plain' });
    await createNote(alice, { title: 'Unrelated', body: 'plain' });

    const { body } = await alice.get(`/api/notes?q=${marker}`);

    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe(matching.body.note.id);
  });

  it('matches against the body', async () => {
    const marker = `Giraffe${Date.now()}`;
    const matching = await createNote(alice, { title: 'Notes', body: `saw a ${marker} today` });
    await createNote(alice, { title: 'Notes', body: 'nothing notable' });

    const { body } = await alice.get(`/api/notes?q=${marker}`);

    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe(matching.body.note.id);
  });

  it('matches case-insensitively', async () => {
    const marker = `Ostrich${Date.now()}`;
    await createNote(alice, { title: marker.toUpperCase(), body: '' });

    const { body } = await alice.get(`/api/notes?q=${marker.toLowerCase()}`);

    expect(body.data).toHaveLength(1);
  });

  it('matches a partial word, not just whole words', async () => {
    const marker = `Falcon${Date.now()}`;
    await createNote(alice, { title: `${marker}ry`, body: '' });

    const { body } = await alice.get(`/api/notes?q=${marker}`);

    expect(body.data).toHaveLength(1);
  });

  it('treats % literally instead of as a wildcard', async () => {
    const marker = `Percent${Date.now()}`;
    await createNote(alice, { title: `${marker} 50% off`, body: '' });
    await createNote(alice, { title: `${marker} full price`, body: '' });

    const { body } = await alice.get(`/api/notes?q=${encodeURIComponent(`${marker} 50%`)}`);

    expect(body.data).toHaveLength(1);
    expect(body.data[0].title).toContain('50%');
  });

  it('treats _ literally instead of as a single-character wildcard', async () => {
    const marker = `Under${Date.now()}`;
    await createNote(alice, { title: `${marker}_score`, body: '' });
    await createNote(alice, { title: `${marker}Xscore`, body: '' });

    const { body } = await alice.get(`/api/notes?q=${marker}_score`);

    expect(body.data).toHaveLength(1);
    expect(body.data[0].title).toBe(`${marker}_score`);
  });

  it('combines with the view filter', async () => {
    const marker = `Otter${Date.now()}`;
    const note = await createNote(alice, { title: marker, body: '' });
    await alice.patch(`/api/notes/${note.body.note.id}`).send({ archived: true });

    const active = await alice.get(`/api/notes?q=${marker}`);
    const archived = await alice.get(`/api/notes?q=${marker}&view=archived`);

    expect(active.body.data).toHaveLength(0);
    expect(archived.body.data).toHaveLength(1);
  });

  it('combines with the tag filter', async () => {
    const marker = `Panda${Date.now()}`;
    const tag = `combo-${Date.now()}`;
    const both = await createNote(alice, { title: marker, body: '', tags: [tag] });
    await createNote(alice, { title: marker, body: '' });

    const { body } = await alice.get(`/api/notes?q=${marker}&tag=${tag}`);

    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe(both.body.note.id);
  });

  it("never returns another user's notes", async () => {
    const marker = `Wombat${Date.now()}`;
    await createNote(alice, { title: marker, body: '' });

    const { body } = await bob.get(`/api/notes?q=${marker}`);

    expect(body.data).toHaveLength(0);
  });

  it('rejects an empty query with 422 rather than treating it as no search', async () => {
    const response = await alice.get('/api/notes?q=');

    expect(response.status).toBe(422);
  });

  it('rejects a query over 200 characters with 422', async () => {
    const response = await alice.get(`/api/notes?q=${'a'.repeat(201)}`);

    expect(response.status).toBe(422);
  });

  it('reports the correct total for paging', async () => {
    const marker = `Koala${Date.now()}`;
    await createNote(alice, { title: marker, body: '' });
    await createNote(alice, { title: marker, body: '' });
    await createNote(alice, { title: marker, body: '' });

    const { body } = await alice.get(`/api/notes?q=${marker}&limit=2`);

    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(3);
  });
});
