-- Biljards' tournaments won by each name.
ALTER TABLE pool_stats ADD COLUMN cups INTEGER NOT NULL DEFAULT 0;
