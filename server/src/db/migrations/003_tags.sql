-- Phase 3: tags and the note↔tag join.
-- Tags are per-user: two people may both have a "research" tag, and they are
-- unrelated rows. Names are stored already normalised (lowercase, hyphenated).

CREATE TABLE tags (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL,
  name       TEXT    NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  UNIQUE (user_id, name)
);

CREATE TABLE note_tags (
  note_id INTEGER NOT NULL,
  tag_id  INTEGER NOT NULL,
  PRIMARY KEY (note_id, tag_id),
  FOREIGN KEY (note_id) REFERENCES notes (id) ON DELETE CASCADE,
  FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
);

-- Supports "which notes carry this tag" and the per-tag counts.
CREATE INDEX idx_note_tags_tag_id ON note_tags (tag_id);
