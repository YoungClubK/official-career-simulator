-- BUG#4 & BUG#5 修复：为副总理和国家中枢行动添加持久化冷却字段
ALTER TABLE player_saves
  ADD COLUMN IF NOT EXISTS vp_action_days JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS central_action_days JSONB NOT NULL DEFAULT '{}';