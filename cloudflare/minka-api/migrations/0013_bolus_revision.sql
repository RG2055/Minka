-- A correction or deletion can leave both rooms' latest timestamps unchanged.
-- Change the opaque revision atomically, including for imports and older writers.
CREATE TABLE IF NOT EXISTS bolus_revision (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  rev TEXT NOT NULL
);
INSERT OR IGNORE INTO bolus_revision (id, rev) VALUES (1, hex(randomblob(16)));

CREATE TRIGGER IF NOT EXISTS bolus_added AFTER INSERT ON bolus_entries
BEGIN
  UPDATE bolus_revision SET rev = hex(randomblob(16)) WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS bolus_corrected AFTER UPDATE ON bolus_entries
BEGIN
  UPDATE bolus_revision SET rev = hex(randomblob(16)) WHERE id = 1;
END;
CREATE TRIGGER IF NOT EXISTS bolus_removed AFTER DELETE ON bolus_entries
BEGIN
  UPDATE bolus_revision SET rev = hex(randomblob(16)) WHERE id = 1;
END;
