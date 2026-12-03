-- Konfektes' records (kalendars mood-gallery-pc.js, the game in the calendar's middle): one row per player name
-- chosen at the game's door (a colleague, or an anonymous animal as in Saziņa). The level is the highest reached,
-- the points every made level's added up.
CREATE TABLE IF NOT EXISTS candy_players (
  name TEXT PRIMARY KEY,
  level INTEGER NOT NULL,
  points INTEGER NOT NULL,
  games INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS candy_players_rank_idx ON candy_players(level DESC, points DESC);
