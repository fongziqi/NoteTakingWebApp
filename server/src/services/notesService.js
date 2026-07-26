import { ApiError } from '../lib/ApiError.js';
import { randomGradient, NOTE_GRADIENTS } from '../lib/noteGradients.js';
import { normaliseTag } from '../lib/normaliseTag.js';
import { setNoteTags, tagsForNotes } from './tagsService.js';

const DEFAULT_LIMIT = 50;

/** Columns a PATCH is allowed to touch, mapped to their database names. */
const PATCHABLE = {
  title: 'title',
  body: 'body',
  starred: 'starred',
  archived: 'archived',
  colorFrom: 'color_from',
  colorTo: 'color_to',
};

/**
 * The note-color picker only ever offers the fixed 5-preset palette — never
 * arbitrary hex — so a patch must name an exact, matching pair.
 */
function assertKnownGradientPair(colorFrom, colorTo) {
  const isKnown = NOTE_GRADIENTS.some((g) => g.from === colorFrom && g.to === colorTo);
  if (!isKnown) {
    throw ApiError.validation({ colorFrom: 'Must be one of the fixed note colors' });
  }
}

const toPublicNote = (row, tags = []) => ({
  id: row.id,
  title: row.title,
  body: row.body,
  colorFrom: row.color_from,
  colorTo: row.color_to,
  starred: Boolean(row.starred),
  archived: Boolean(row.archived),
  tags,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/** Translates a `view` into its WHERE fragment. */
function viewClause(view) {
  switch (view) {
    case 'starred':
      // Starred excludes archived — an archived note isn't in the working set.
      return 'AND starred = 1 AND archived = 0';
    case 'archived':
      return 'AND archived = 1';
    default:
      return 'AND archived = 0';
  }
}

/** Restricts to notes carrying a given tag exactly — the committed sidebar/dropdown filter. */
const TAG_FILTER = `AND EXISTS (
  SELECT 1 FROM note_tags nt
  JOIN tags t ON t.id = nt.tag_id
  WHERE nt.note_id = notes.id AND t.name = ?
)`;

/** Restricts to notes carrying any tag whose name contains the substring — the live "#word" search. */
const TAG_SUBSTRING_FILTER = `AND EXISTS (
  SELECT 1 FROM note_tags nt
  JOIN tags t ON t.id = nt.tag_id
  WHERE nt.note_id = notes.id AND t.name LIKE ? ESCAPE '\\'
)`;

/**
 * Escapes SQLite's LIKE wildcards (`%`, `_`) in user input so a search for
 * "50%" or "under_score" matches literally instead of as a pattern.
 */
const escapeLike = (value) => value.replace(/[\\%_]/g, (char) => `\\${char}`);

const SEARCH_FILTER = 'AND (title LIKE ? ESCAPE \'\\\' OR body LIKE ? ESCAPE \'\\\')';

export async function listNotes(
  db,
  userId,
  { view = 'all', tag, tagQuery, q, limit = DEFAULT_LIMIT, offset = 0 } = {},
) {
  const filter = viewClause(view);
  const normalisedTag = tag ? normaliseTag(tag) : null;
  const tagClause = normalisedTag ? TAG_FILTER : '';

  const trimmedTagQuery = tagQuery?.trim();
  const tagQueryClause = trimmedTagQuery ? TAG_SUBSTRING_FILTER : '';
  const tagQueryPattern = trimmedTagQuery ? `%${escapeLike(normaliseTag(trimmedTagQuery))}%` : null;

  const trimmedQuery = q?.trim();
  const searchClause = trimmedQuery ? SEARCH_FILTER : '';
  const searchPattern = trimmedQuery ? `%${escapeLike(trimmedQuery)}%` : null;

  // Order matters: these are positional parameters, matched to the clauses above.
  const params = [
    ...(normalisedTag ? [normalisedTag] : []),
    ...(tagQueryPattern ? [tagQueryPattern] : []),
    ...(searchPattern ? [searchPattern, searchPattern] : []),
  ];

  const { total } = await db.get(
    `SELECT COUNT(*) AS total FROM notes
     WHERE user_id = ? ${filter} ${tagClause} ${tagQueryClause} ${searchClause}`,
    userId,
    ...params,
  );

  const rows = await db.all(
    `SELECT * FROM notes
     WHERE user_id = ? ${filter} ${tagClause} ${tagQueryClause} ${searchClause}
     ORDER BY starred DESC, updated_at DESC, id DESC
     LIMIT ? OFFSET ?`,
    userId,
    ...params,
    limit,
    offset,
  );

  const tagMap = await tagsForNotes(
    db,
    rows.map((row) => row.id),
  );

  return {
    data: rows.map((row) => toPublicNote(row, tagMap.get(row.id) ?? [])),
    meta: { total, limit, offset },
  };
}

/**
 * Fetches a note the user owns.
 * A note belonging to somebody else is reported as 404, not 403 — the API must
 * never confirm that another user's note exists.
 */
export async function getNote(db, userId, id) {
  const row = await db.get('SELECT * FROM notes WHERE id = ? AND user_id = ?', id, userId);
  if (!row) throw ApiError.notFound('Note not found');

  const tagMap = await tagsForNotes(db, [row.id]);
  return toPublicNote(row, tagMap.get(row.id) ?? []);
}

export async function createNote(db, userId, { title = '', body = '', tags } = {}) {
  const now = Date.now();
  const { from, to } = randomGradient();

  // The note and its tags land together or not at all.
  await db.exec('BEGIN');
  try {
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

    if (tags) {
      await setNoteTags(db, userId, result.lastID, tags);
    }

    await db.exec('COMMIT');
    return getNote(db, userId, result.lastID);
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }
}

export async function updateNote(db, userId, id, patch = {}) {
  // Confirms ownership before writing; throws 404 when absent or not ours.
  await getNote(db, userId, id);

  if ('colorFrom' in patch || 'colorTo' in patch) {
    if (!patch.colorFrom || !patch.colorTo) {
      throw ApiError.validation({ colorFrom: 'colorFrom and colorTo must be sent together' });
    }
    assertKnownGradientPair(patch.colorFrom, patch.colorTo);
  }

  // Archiving clears starred, so it can't resurface after an unarchive — the
  // note stays "not starred" rather than silently remembering a star that
  // was hidden the whole time it was archived.
  if (patch.archived === true) {
    patch = { ...patch, starred: false };
  }

  const entries = Object.entries(patch).filter(([key]) => key in PATCHABLE);
  const hasTags = Array.isArray(patch.tags);
  if (entries.length === 0 && !hasTags) return getNote(db, userId, id);

  await db.exec('BEGIN');
  try {
    if (entries.length > 0) {
      const assignments = entries.map(([key]) => `${PATCHABLE[key]} = ?`);
      const values = entries.map(([, value]) =>
        typeof value === 'boolean' ? Number(value) : value,
      );

      await db.run(
        `UPDATE notes SET ${assignments.join(', ')}, updated_at = ? WHERE id = ? AND user_id = ?`,
        ...values,
        Date.now(),
        id,
        userId,
      );
    }

    if (hasTags) {
      await setNoteTags(db, userId, id, patch.tags);
      // A tag change is an edit to the note, even with no column touched.
      await db.run('UPDATE notes SET updated_at = ? WHERE id = ? AND user_id = ?', Date.now(), id, userId);
    }

    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }

  return getNote(db, userId, id);
}

export async function deleteNote(db, userId, id) {
  // note_tags rows disappear via ON DELETE CASCADE.
  const result = await db.run('DELETE FROM notes WHERE id = ? AND user_id = ?', id, userId);
  if (result.changes === 0) throw ApiError.notFound('Note not found');
}
