-- Biljards' statistics. pool_vs: each name's games won and lost against each opponent (a computer player's number, or
-- the other one's name in a game for two). pool_stats: shots, shots that potted, balls, fouls and the row of games won.
CREATE TABLE IF NOT EXISTS pool_vs (
  name TEXT NOT NULL,
  vs TEXT NOT NULL,
  won INTEGER NOT NULL,
  lost INTEGER NOT NULL,
  PRIMARY KEY (name, vs)
);
CREATE TABLE IF NOT EXISTS pool_stats (
  name TEXT PRIMARY KEY,
  shots INTEGER NOT NULL,
  hits INTEGER NOT NULL,
  pots INTEGER NOT NULL,
  fouls INTEGER NOT NULL,
  streak INTEGER NOT NULL,
  best INTEGER NOT NULL
);
