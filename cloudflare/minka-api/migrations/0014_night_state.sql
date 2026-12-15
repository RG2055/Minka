-- Active plan and room layout have independent revisions and lifetimes.
-- Historical statistics remain in night_stats_log after these rows expire.
CREATE TABLE IF NOT EXISTS night_state (
  date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('order', 'rooms')),
  revision TEXT NOT NULL,
  body TEXT NOT NULL,
  expires INTEGER NOT NULL,
  PRIMARY KEY (date, kind)
);
CREATE INDEX IF NOT EXISTS night_state_expiry ON night_state(expires);
