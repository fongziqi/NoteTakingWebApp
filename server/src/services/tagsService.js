import { ApiError } from '../lib/ApiError.js';
import { normaliseTag } from '../lib/normaliseTag.js';

const toPublicTag = (row) => ({
  id: row.id,
  name: row.name,
  noteCount: row.note_count ?? 0,
});

/**
 * A user's tags with the number of notes carrying each.
 * Archived notes are excluded, so the count matches the working set the
 * sidebar filters over.
 */
export async function listTags(db, userId) {
  const rows = await db.all(
    `SELECT t.id, t.name, COUNT(n.id) AS note_count
     FROM tags t
     LEFT JOIN note_tags nt ON nt.tag_id = t.id
     LEFT JOIN notes n ON n.id = nt.note_id AND n.archived = 0
     WHERE t.user_id = ?
     GROUP BY t.id, t.name
     ORDER BY t.name`,
    userId,
  );

  return rows.map(toPublicTag);
}

export async function createTag(db, userId, name) {
  const normalised = normaliseTag(name);

  const existing = await db.get(
    'SELECT id FROM tags WHERE user_id = ? AND name = ?',
    userId,
    normalised,
  );
  if (existing) {
    throw ApiError.conflict('That tag already exists', { name: 'already exists' });
  }

  const result = await db.run(
    'INSERT INTO tags (user_id, name, created_at) VALUES (?, ?, ?)',
    userId,
    normalised,
    Date.now(),
  );

  return { id: result.lastID, name: normalised, noteCount: 0 };
}

export async function deleteTag(db, userId, id) {
  // note_tags rows disappear via ON DELETE CASCADE.
  const result = await db.run('DELETE FROM tags WHERE id = ? AND user_id = ?', id, userId);
  if (result.changes === 0) throw ApiError.notFound('Tag not found');
}

/**
 * Resolves tag names to ids for this user, creating any that don't exist yet.
 * Typing a new tag on a note is how most tags get created, so this is the
 * common path. Must run inside the caller's transaction.
 *
 * @returns {Promise<number[]>} tag ids, deduplicated
 */
export async function ensureTags(db, userId, names) {
  const unique = [...new Set(names.map(normaliseTag).filter(Boolean))];
  if (unique.length === 0) return [];

  const now = Date.now();
  for (const name of unique) {
    await db.run(
      'INSERT OR IGNORE INTO tags (user_id, name, created_at) VALUES (?, ?, ?)',
      userId,
      name,
      now,
    );
  }

  const placeholders = unique.map(() => '?').join(', ');
  const rows = await db.all(
    `SELECT id FROM tags WHERE user_id = ? AND name IN (${placeholders})`,
    userId,
    ...unique,
  );

  return rows.map((row) => row.id);
}

/** Replaces a note's tag set. Must run inside the caller's transaction. */
export async function setNoteTags(db, userId, noteId, names) {
  const tagIds = await ensureTags(db, userId, names);

  await db.run('DELETE FROM note_tags WHERE note_id = ?', noteId);
  for (const tagId of tagIds) {
    await db.run('INSERT INTO note_tags (note_id, tag_id) VALUES (?, ?)', noteId, tagId);
  }
}

/**
 * Tag names for many notes in one query, keyed by note id.
 * Fetching per note would be an N+1 on every list request.
 */
export async function tagsForNotes(db, noteIds) {
  if (noteIds.length === 0) return new Map();

  const placeholders = noteIds.map(() => '?').join(', ');
  const rows = await db.all(
    `SELECT nt.note_id, t.name
     FROM note_tags nt
     JOIN tags t ON t.id = nt.tag_id
     WHERE nt.note_id IN (${placeholders})
     ORDER BY t.name`,
    ...noteIds,
  );

  return rows.reduce((map, row) => {
    const names = map.get(row.note_id) ?? [];
    names.push(row.name);
    return map.set(row.note_id, names);
  }, new Map());
}
