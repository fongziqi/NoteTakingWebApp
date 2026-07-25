import { ApiError } from '../lib/ApiError.js';
import { randomGradient } from '../lib/noteGradients.js';

const DEFAULT_LIMIT = 50;

/** Columns a PATCH is allowed to touch, mapped to their database names. */
const PATCHABLE = {
  title: 'title',
  body: 'body',
  starred: 'starred',
  archived: 'archived',
};

const toPublicNote = (row) => ({
  id: row.id,
  title: row.title,
  body: row.body,
  colorFrom: row.color_from,
  colorTo: row.color_to,
  starred: Boolean(row.starred),
  archived: Boolean(row.archived),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/** Translates a `view` into its WHERE fragment. */
function viewClause(view) {
  switch (view) {
    case 'starred':
      // Starred excludes archived — an archived note isn't in the working set.
      return { sql: 'AND starred = 1 AND archived = 0', params: [] };
    case 'archived':
      return { sql: 'AND archived = 1', params: [] };
    default:
      return { sql: 'AND archived = 0', params: [] };
  }
}

export async function listNotes(db, userId, { view = 'all', limit = DEFAULT_LIMIT, offset = 0 } = {}) {
  const { sql: filter, params } = viewClause(view);

  const { total } = await db.get(
    `SELECT COUNT(*) AS total FROM notes WHERE user_id = ? ${filter}`,
    userId,
    ...params,
  );

  const rows = await db.all(
    `SELECT * FROM notes
     WHERE user_id = ? ${filter}
     ORDER BY updated_at DESC, id DESC
     LIMIT ? OFFSET ?`,
    userId,
    ...params,
    limit,
    offset,
  );

  return { data: rows.map(toPublicNote), meta: { total, limit, offset } };
}

/**
 * Fetches a note the user owns.
 * A note belonging to somebody else is reported as 404, not 403 — the API must
 * never confirm that another user's note exists.
 */
export async function getNote(db, userId, id) {
  const row = await db.get('SELECT * FROM notes WHERE id = ? AND user_id = ?', id, userId);
  if (!row) throw ApiError.notFound('Note not found');
  return toPublicNote(row);
}

export async function createNote(db, userId, { title = '', body = '' } = {}) {
  const now = Date.now();
  const { from, to } = randomGradient();

  const result = await db.run(
    `INSERT INTO notes (user_id, title, body, color_from, color_to, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    userId,
    title,
    body,
    from,
    to,
    now,
    now,
  );

  return getNote(db, userId, result.lastID);
}

export async function updateNote(db, userId, id, patch = {}) {
  // Confirms ownership before writing; throws 404 when absent or not ours.
  await getNote(db, userId, id);

  const entries = Object.entries(patch).filter(([key]) => key in PATCHABLE);
  if (entries.length === 0) return getNote(db, userId, id);

  const assignments = entries.map(([key]) => `${PATCHABLE[key]} = ?`);
  const values = entries.map(([, value]) => (typeof value === 'boolean' ? Number(value) : value));

  await db.run(
    `UPDATE notes SET ${assignments.join(', ')}, updated_at = ? WHERE id = ? AND user_id = ?`,
    ...values,
    Date.now(),
    id,
    userId,
  );

  return getNote(db, userId, id);
}

export async function deleteNote(db, userId, id) {
  const result = await db.run('DELETE FROM notes WHERE id = ? AND user_id = ?', id, userId);
  if (result.changes === 0) throw ApiError.notFound('Note not found');
}
