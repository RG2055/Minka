-- Biljards' journey: each name's best stars on each level (0 up), so a colleague's way goes on at any computer.
CREATE TABLE IF NOT EXISTS pool_path (
  name TEXT NOT NULL,
  lvl INTEGER NOT NULL,
  stars INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (name, lvl)
);
