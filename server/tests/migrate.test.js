import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../src/db/connection.js';
import { migrate } from '../src/db/migrate.js';

let dir;
let db;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'noted-migrations-'));
  db = await openDb(':memory:');
});

afterEach(async () => {
  await db.close();
  await rm(dir, { recursive: true, force: true });
});

describe('migrate', () => {
  it('creates the tracking table when there is nothing to apply', async () => {
    const applied = await migrate(db, dir);

    expect(applied).toEqual([]);
    const table = await db.get(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = '_migrations'",
    );
    expect(table?.name).toBe('_migrations');
  });

  it('applies pending migrations in filename order', async () => {
    await writeFile(join(dir, '002_second.sql'), 'CREATE TABLE second (id INTEGER PRIMARY KEY);');
    await writeFile(join(dir, '001_first.sql'), 'CREATE TABLE first (id INTEGER PRIMARY KEY);');

    const applied = await migrate(db, dir);

    expect(applied).toEqual(['001_first.sql', '002_second.sql']);
    const rows = await db.all('SELECT name FROM _migrations ORDER BY name');
    expect(rows.map((row) => row.name)).toEqual(['001_first.sql', '002_second.sql']);
  });

  it('is idempotent — a second run applies nothing', async () => {
    await writeFile(join(dir, '001_first.sql'), 'CREATE TABLE first (id INTEGER PRIMARY KEY);');

    await migrate(db, dir);
    const second = await migrate(db, dir);

    expect(second).toEqual([]);
  });

  it('rolls back and records nothing when a migration fails', async () => {
    await writeFile(join(dir, '001_broken.sql'), 'CREATE TABLE ok (id INTEGER); THIS IS NOT SQL;');

    await expect(migrate(db, dir)).rejects.toThrow(/001_broken\.sql/);

    const rows = await db.all('SELECT name FROM _migrations');
    expect(rows).toEqual([]);
    const table = await db.get("SELECT name FROM sqlite_master WHERE name = 'ok'");
    expect(table).toBeUndefined();
  });
});
