-- Kaķu miegs (kalendars mk-catnap.js, the cats' puzzle in the calendar's middle): one row per player name chosen at
-- the game's door, as Konfektes (a colleague, or an anonymous animal). Only the furthest level, so a repeated or
-- out-of-order save never takes anyone back.
CREATE TABLE IF NOT EXISTS catnap_players (
  name TEXT PRIMARY KEY,
  level INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS catnap_players_rank_idx ON catnap_players(level DESC, updated_at ASC);
