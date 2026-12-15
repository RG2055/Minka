-- An opaque per-day version also covers removals and source/time corrections.
CREATE TABLE IF NOT EXISTS coffee_revisions (date TEXT PRIMARY KEY, rev TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS coffee_events_insert AFTER INSERT ON coffee_events
BEGIN
  INSERT INTO coffee_revisions(date, rev) SELECT NEW.date, hex(randomblob(16)) WHERE 1 ON CONFLICT(date) DO UPDATE SET rev=excluded.rev;
END;
CREATE TRIGGER IF NOT EXISTS coffee_events_update AFTER UPDATE ON coffee_events
BEGIN
  INSERT INTO coffee_revisions(date, rev) SELECT NEW.date, hex(randomblob(16)) WHERE 1 ON CONFLICT(date) DO UPDATE SET rev=excluded.rev;
  INSERT INTO coffee_revisions(date, rev) SELECT OLD.date, hex(randomblob(16)) WHERE OLD.date <> NEW.date ON CONFLICT(date) DO UPDATE SET rev=excluded.rev;
END;
CREATE TRIGGER IF NOT EXISTS coffee_events_delete AFTER DELETE ON coffee_events
BEGIN
  INSERT INTO coffee_revisions(date, rev) SELECT OLD.date, hex(randomblob(16)) WHERE 1 ON CONFLICT(date) DO UPDATE SET rev=excluded.rev;
END;
CREATE TRIGGER IF NOT EXISTS coffee_counts_insert AFTER INSERT ON coffee_counts
BEGIN
  INSERT INTO coffee_revisions(date, rev) SELECT NEW.date, hex(randomblob(16)) WHERE 1 ON CONFLICT(date) DO UPDATE SET rev=excluded.rev;
END;
CREATE TRIGGER IF NOT EXISTS coffee_counts_update AFTER UPDATE ON coffee_counts
BEGIN
  INSERT INTO coffee_revisions(date, rev) SELECT NEW.date, hex(randomblob(16)) WHERE 1 ON CONFLICT(date) DO UPDATE SET rev=excluded.rev;
  INSERT INTO coffee_revisions(date, rev) SELECT OLD.date, hex(randomblob(16)) WHERE OLD.date <> NEW.date ON CONFLICT(date) DO UPDATE SET rev=excluded.rev;
END;
CREATE TRIGGER IF NOT EXISTS coffee_counts_delete AFTER DELETE ON coffee_counts
BEGIN
  INSERT INTO coffee_revisions(date, rev) SELECT OLD.date, hex(randomblob(16)) WHERE 1 ON CONFLICT(date) DO UPDATE SET rev=excluded.rev;
END;
