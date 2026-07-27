ALTER TABLE player_saves
  ADD COLUMN IF NOT EXISTS hearing_last_day integer NOT NULL DEFAULT 0;