-- Konfektes v2: each finished game counted once (play_id from the game, so a retried POST adds nothing), each
-- level's best per player (replaying a level only adds what beats its own best), and each player's progress
-- (stars, collection, badges) so it follows the name to any computer. candy_players keeps its old totals.
CREATE TABLE IF NOT EXISTS candy_plays (
  play_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  level INTEGER NOT NULL,
  score INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS candy_level_best (
  name TEXT NOT NULL,
  level INTEGER NOT NULL,
  best INTEGER NOT NULL,
  stars INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (name, level)
);
CREATE TABLE IF NOT EXISTS candy_progress (
  name TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
