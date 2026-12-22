-- Biljards 9 (kalendars mk-pool.js, nine-ball in the calendar's middle). pool_plays: each finished game counted once
-- by its own id, so a retried POST adds nothing. pool_players: everyone's totals. pool_days: each name's best on the
-- day's shared table.
CREATE TABLE IF NOT EXISTS pool_plays (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pool_players (
  name TEXT PRIMARY KEY,
  points INTEGER NOT NULL,
  games INTEGER NOT NULL,
  wins INTEGER NOT NULL,
  run INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pool_days (
  day TEXT NOT NULL,
  name TEXT NOT NULL,
  score INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (day, name)
);
