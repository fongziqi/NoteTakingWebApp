-- Phase 6: index tuning.
-- listNotes now orders every view by (starred DESC, updated_at DESC, id DESC)
-- so starred notes stay pinned to the top. The old (user_id, archived,
-- updated_at DESC) index couldn't satisfy that sort — starred wasn't part of
-- it, forcing a separate in-memory sort. This single composite index covers
-- the WHERE + ORDER BY of all three views (all/starred/archived) directly:
--   all:      WHERE user_id=? AND archived=0                ORDER BY starred DESC, updated_at DESC
--   starred:  WHERE user_id=? AND archived=0 AND starred=1   ORDER BY starred DESC, updated_at DESC
--   archived: WHERE user_id=? AND archived=1                 ORDER BY starred DESC, updated_at DESC
-- It supersedes both idx_notes_user_archived_updated and idx_notes_user_starred.

DROP INDEX idx_notes_user_archived_updated;
DROP INDEX idx_notes_user_starred;

-- `id DESC` covers the query's final tie-break too (ORDER BY ..., id DESC),
-- letting SQLite satisfy the whole listing query as a covering-index scan
-- with no separate sort step (confirmed via EXPLAIN QUERY PLAN).
CREATE INDEX idx_notes_user_archived_starred_updated
  ON notes (user_id, archived, starred DESC, updated_at DESC, id DESC);
