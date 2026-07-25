import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { openDb, getDb } from './connection.js';

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'migrations');

/** Numbered `.sql` files, applied in filename order. */
async function readMigrationFiles(dir) {
  try {
    const entries = await readdir(dir);
    return entries.filter((name) => name.endsWith('.sql')).sort();
  } catch (error) {
    // No migrations directory yet is a valid state, not a failure.
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

/**
 * Applies every migration the database has not seen yet.
 * Each file runs inside its own transaction: it either lands whole or not at all.
 *
 * @returns {Promise<string[]>} the migration names applied by this run
 */
export async function migrate(db, dir = MIGRATIONS_DIR) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name       TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL
    )
  `);

  const rows = await db.all('SELECT name FROM _migrations');
  const already = new Set(rows.map((row) => row.name));

  const files = await readMigrationFiles(dir);
  const pending = files.filter((name) => !already.has(name));

  const applied = [];
  for (const name of pending) {
    const sql = await readFile(join(dir, name), 'utf8');

    await db.exec('BEGIN');
    try {
      await db.exec(sql);
      await db.run('INSERT INTO _migrations (name, applied_at) VALUES (?, ?)', name, Date.now());
      await db.exec('COMMIT');
      applied.push(name);
    } catch (error) {
      await db.exec('ROLLBACK');
      throw new Error(`Migration failed: ${name}\n${error.message}`, { cause: error });
    }
  }

  return applied;
}

/** Convenience for the running server and tests: open, migrate, keep the handle. */
export async function migrateDefault() {
  const db = await getDb();
  return migrate(db);
}

// CLI entry: `npm run migrate`
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const db = await openDb();
  try {
    const applied = await migrate(db);
    if (applied.length === 0) {
      console.warn('Migrations: already up to date.');
    } else {
      console.warn(`Migrations applied:\n${applied.map((n) => `  • ${n}`).join('\n')}`);
    }
  } finally {
    await db.close();
  }
}
