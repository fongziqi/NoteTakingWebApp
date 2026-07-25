-- Phase 2: notes.
-- `category_id` arrives in Phase 4 (ALTER TABLE ADD COLUMN) once `categories`
-- exists; `note_tags` arrives in Phase 3. Timestamps are epoch milliseconds.

CREATE TABLE notes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL,
  title      TEXT    NOT NULL DEFAULT '',
  body       TEXT    NOT NULL DEFAULT '',
  -- Gradient accent, chosen from the fixed 5-preset palette on create.
  color_from TEXT    NOT NULL,
  color_to   TEXT    NOT NULL,
  starred    INTEGER NOT NULL DEFAULT 0 CHECK (starred IN (0, 1)),
  archived   INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Serves the default listing: a user's unarchived notes, newest edit first.
CREATE INDEX idx_notes_user_archived_updated ON notes (user_id, archived, updated_at DESC);
CREATE INDEX idx_notes_user_starred ON notes (user_id, starred);
