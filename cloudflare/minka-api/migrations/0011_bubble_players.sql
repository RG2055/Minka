-- Saldumu Burbuļi (kalendars mk-bubble.js, the bubble shooter in the calendar's middle): one row per player name chosen
-- at the game's door. Each number only keeps its highest, so a repeated or older save from another computer never
-- takes anyone back.
CREATE TABLE IF NOT EXISTS bubble_players (
  name TEXT PRIMARY KEY,
  level INTEGER NOT NULL,
  stars INTEGER NOT NULL,
  points INTEGER NOT NULL,
  pro_best INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
