-- One derived snapshot shared by /api/ns-stats and the V17 refresh.
-- Invalidate in the same transaction, including bed-only edits and imports.
CREATE TABLE IF NOT EXISTS night_stats_cache (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL DEFAULT 0,
  body TEXT
);
INSERT OR IGNORE INTO night_stats_cache (id) VALUES (1);

CREATE TRIGGER IF NOT EXISTS night_stats_added AFTER INSERT ON night_stats_log
BEGIN
  UPDATE night_stats_cache SET revision = revision + 1, body = NULL WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS night_stats_corrected AFTER UPDATE ON night_stats_log
BEGIN
  UPDATE night_stats_cache SET revision = revision + 1, body = NULL WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS night_stats_removed AFTER DELETE ON night_stats_log
BEGIN
  UPDATE night_stats_cache SET revision = revision + 1, body = NULL WHERE id = 1;
END;
