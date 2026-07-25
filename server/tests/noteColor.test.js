import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closeDb } from '../src/db/connection.js';
import { migrateDefault } from '../src/db/migrate.js';
import { NOTE_GRADIENTS } from '../src/lib/noteGradients.js';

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

describe('PATCH /api/notes/:id — color picker', () => {
  it('accepts a known gradient pair and persists it', async () => {
    const note = await createNote(alice, { title: 'Recolor me' });
    const target = NOTE_GRADIENTS.find(
      (g) => g.from !== note.body.note.colorFrom || g.to !== note.body.note.colorTo,
    );

    const response = await alice
      .patch(`/api/notes/${note.body.note.id}`)
      .send({ colorFrom: target.from, colorTo: target.to });

    expect(response.status).toBe(200);
    expect(response.body.note.colorFrom).toBe(target.from);
    expect(response.body.note.colorTo).toBe(target.to);
  });

  it('persists across a fresh read, not just the patch response', async () => {
    const note = await createNote(alice, { title: 'Recolor me' });
    const target = NOTE_GRADIENTS[2];

    await alice
      .patch(`/api/notes/${note.body.note.id}`)
      .send({ colorFrom: target.from, colorTo: target.to });
    const after = await alice.get(`/api/notes/${note.body.note.id}`);

    expect(after.body.note.colorFrom).toBe(target.from);
    expect(after.body.note.colorTo).toBe(target.to);
  });

  it('rejects a colorFrom/colorTo pair that is not one of the 5 fixed presets', async () => {
    const note = await createNote(alice, { title: 'No arbitrary hex' });

    const response = await alice
      .patch(`/api/notes/${note.body.note.id}`)
      .send({ colorFrom: '#000000', colorTo: '#ffffff' });

    expect(response.status).toBe(422);
    expect(response.body.error.details).toHaveProperty('colorFrom');
  });

  it('rejects mismatched from/to — a real from paired with a different preset\'s to', async () => {
    const note = await createNote(alice, { title: 'Mismatched' });
    const [presetA, presetB] = NOTE_GRADIENTS;

    const response = await alice
      .patch(`/api/notes/${note.body.note.id}`)
      .send({ colorFrom: presetA.from, colorTo: presetB.to });

    expect(response.status).toBe(422);
  });

  it('rejects colorFrom without colorTo', async () => {
    const note = await createNote(alice, { title: 'Half a pair' });

    const response = await alice
      .patch(`/api/notes/${note.body.note.id}`)
      .send({ colorFrom: NOTE_GRADIENTS[0].from });

    expect(response.status).toBe(422);
    expect(response.body.error.details).toHaveProperty('colorFrom');
  });

  it('rejects a malformed hex string with 422', async () => {
    const note = await createNote(alice, { title: 'Bad hex' });

    const response = await alice
      .patch(`/api/notes/${note.body.note.id}`)
      .send({ colorFrom: 'not-a-color', colorTo: NOTE_GRADIENTS[0].to });

    expect(response.status).toBe(422);
  });

  it("refuses to recolor another user's note", async () => {
    const note = await createNote(alice, { title: "Alice's note" });
    const target = NOTE_GRADIENTS[1];

    const response = await bob
      .patch(`/api/notes/${note.body.note.id}`)
      .send({ colorFrom: target.from, colorTo: target.to });

    expect(response.status).toBe(404);
  });

  it('leaves title and body untouched when only the color changes', async () => {
    const note = await createNote(alice, { title: 'Stays put', body: 'Untouched body' });
    const target = NOTE_GRADIENTS[3];

    const response = await alice
      .patch(`/api/notes/${note.body.note.id}`)
      .send({ colorFrom: target.from, colorTo: target.to });

    expect(response.body.note).toMatchObject({ title: 'Stays put', body: 'Untouched body' });
  });
});
