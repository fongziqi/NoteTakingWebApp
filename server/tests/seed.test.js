import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../src/db/connection.js';
import { seed, DEMO_EMAIL, DEMO_PASSWORD } from '../src/db/seed.js';
import { verifyCredentials } from '../src/services/authService.js';
import { listNotes } from '../src/services/notesService.js';

let db;

beforeEach(async () => {
  db = await openDb(':memory:');
});

afterEach(async () => {
  await db.close();
});

describe('seed', () => {
  it('creates a demo account that can actually log in', async () => {
    const result = await seed(db);

    expect(result.seeded).toBe(true);
    const user = await verifyCredentials(db, { email: DEMO_EMAIL, password: DEMO_PASSWORD });
    expect(user.id).toBe(result.userId);
  });

  it('populates notes covering starred, archived, and tagged states', async () => {
    const { userId } = await seed(db);

    const all = await listNotes(db, userId, { view: 'all' });
    const starred = await listNotes(db, userId, { view: 'starred' });
    const archived = await listNotes(db, userId, { view: 'archived' });

    expect(all.meta.total).toBe(4); // 5 seeded, 1 archived (excluded from "all")
    expect(starred.data.length).toBeGreaterThan(0);
    expect(archived.data.length).toBe(1);
    expect(all.data.some((note) => note.tags.length > 0)).toBe(true);
  });

  it('is safe to run twice — a no-op the second time, no duplicate account or notes', async () => {
    const first = await seed(db);
    const second = await seed(db);

    expect(second.seeded).toBe(false);
    expect(second.userId).toBe(first.userId);

    const users = await db.all('SELECT id FROM users WHERE email = ?', DEMO_EMAIL);
    expect(users).toHaveLength(1);
    const notes = await listNotes(db, first.userId, { view: 'all', limit: 100 });
    expect(notes.meta.total).toBe(4);
  });
});
