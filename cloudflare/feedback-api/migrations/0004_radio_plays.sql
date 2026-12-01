-- How many times a station was switched on during a shift day (the mood card's radio bar counts every switch).
-- Rows from before count as one play.
ALTER TABLE radio_days ADD COLUMN plays INTEGER NOT NULL DEFAULT 1;
