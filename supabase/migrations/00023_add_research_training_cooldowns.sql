
ALTER TABLE player_saves
  ADD COLUMN IF NOT EXISTS research_cooldowns jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS training_cooldowns jsonb NOT NULL DEFAULT '{}';
