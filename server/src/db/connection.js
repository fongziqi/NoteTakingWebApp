import { dirname } from 'node:path';
import { mkdir } from 'node:fs/promises';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import { config } from '../config.js';

/**
 * Opens a SQLite connection with the pragmas the schema depends on.
 *
 * The `sqlite` wrapper gives every call a promise, so the whole data layer is
 * genuinely `await`-ed rather than blocking the event loop.
 */
export async function openDb(filename = config.databasePath) {
  // In-memory databases have no directory to create.
  if (filename !== ':memory:') {
    await mkdir(dirname(filename), { recursive: true });
  }

  const db = await open({ filename, driver: sqlite3.Database });

  // Enforced per connection, not per database — must be set every time.
  await db.exec('PRAGMA foreign_keys = ON');
  await db.exec('PRAGMA journal_mode = WAL');

  return db;
}

/** Lazily-created connection shared by the running server. */
let instance = null;

export async function getDb() {
  instance ??= await openDb();
  return instance;
}

export async function closeDb() {
  if (instance) {
    await instance.close();
    instance = null;
  }
}
