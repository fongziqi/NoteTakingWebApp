-- Phase 1: users and sessions.
-- Timestamps are integer epoch milliseconds, UTC.

CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT    NOT NULL UNIQUE,
  password_hash TEXT    NOT NULL,
  display_name  TEXT    NOT NULL,
  created_at    INTEGER NOT NULL
);

-- Email is compared case-insensitively; stored already normalised to lowercase.
CREATE UNIQUE INDEX idx_users_email ON users (email);

CREATE TABLE sessions (
  id         TEXT    PRIMARY KEY,          -- high-entropy random token, never a guessable id
  user_id    INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Supports both the sliding-expiry lookup and sweeping expired rows.
CREATE INDEX idx_sessions_expires_at ON sessions (expires_at);
CREATE INDEX idx_sessions_user_id ON sessions (user_id);
