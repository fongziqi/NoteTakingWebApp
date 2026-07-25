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

describe('GET /api/notes?tagQuery= — live substring tag search', () => {
  it('matches a tag containing the substring, not just an exact tag', async () => {
    const stem = `write${Date.now()}`;
    const matching = await createNote(alice, { title: 'Has a matching tag', tags: [`${stem}-ing`] });
    await createNote(alice, { title: 'No matching tag', tags: ['unrelated'] });

    const { body } = await alice.get(`/api/notes?tagQuery=${stem}`);

    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe(matching.body.note.id);
  });

  it('matches any note carrying at least one tag containing the substring', async () => {
    const stem = `over${Date.now()}`;
    const first = await createNote(alice, { title: 'One', tags: [`${stem}lap`] });
    const second = await createNote(alice, { title: 'Two', tags: [`re${stem}`] });
    await createNote(alice, { title: 'Three', tags: ['unrelated'] });

    const { body } = await alice.get(`/api/notes?tagQuery=${stem}`);

    expect(body.data.map((note) => note.id).sort()).toEqual(
      [first.body.note.id, second.body.note.id].sort(),
    );
  });

  it('is case-insensitive and normalises the same way stored tags are', async () => {
    const stem = `Design${Date.now()}`;
    await createNote(alice, { title: 'Cased', tags: [`${stem} Systems`] });

    const { body } = await alice.get(`/api/notes?tagQuery=${stem.toLowerCase()}`);

    expect(body.data).toHaveLength(1);
  });

  it('treats % and _ literally rather than as SQL wildcards', async () => {
    const stem = `pct${Date.now()}`;
    await createNote(alice, { title: 'Literal percent', tags: [`${stem}-50%`] });
    await createNote(alice, { title: 'No percent here', tags: [`${stem}-full`] });

    const { body } = await alice.get(`/api/notes?tagQuery=${encodeURIComponent(`${stem}-50%`)}`);

    expect(body.data).toHaveLength(1);
    expect(body.data[0].title).toBe('Literal percent');
  });

  it('combines with the committed exact tag filter (AND, not OR)', async () => {
    const committed = `exact${Date.now()}`;
    const stem = `partial${Date.now()}`;
    const both = await createNote(alice, { title: 'Both', tags: [committed, `${stem}-x`] });
    await createNote(alice, { title: 'Only exact', tags: [committed] });
    await createNote(alice, { title: 'Only substring', tags: [`${stem}-y`] });

    const { body } = await alice.get(`/api/notes?tag=${committed}&tagQuery=${stem}`);

    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe(both.body.note.id);
  });

  it('combines with the view filter', async () => {
    const stem = `arch${Date.now()}`;
    const note = await createNote(alice, { title: 'Will archive', tags: [`${stem}ived-note`] });
    await alice.patch(`/api/notes/${note.body.note.id}`).send({ archived: true });

    const active = await alice.get(`/api/notes?tagQuery=${stem}`);
    const archived = await alice.get(`/api/notes?tagQuery=${stem}&view=archived`);

    expect(active.body.data).toHaveLength(0);
    expect(archived.body.data).toHaveLength(1);
  });

  it("never returns another user's notes for a matching substring", async () => {
    const stem = `shared${Date.now()}`;
    await createNote(alice, { title: "Alice's", tags: [`${stem}-tag`] });
    await createNote(bob, { title: "Bob's", tags: [`${stem}-tag`] });

    const { body } = await bob.get(`/api/notes?tagQuery=${stem}`);

    expect(body.data).toHaveLength(1);
    expect(body.data[0].title).toBe("Bob's");
  });

  it('rejects an empty tagQuery with 422', async () => {
    const response = await alice.get('/api/notes?tagQuery=');

    expect(response.status).toBe(422);
  });
});
